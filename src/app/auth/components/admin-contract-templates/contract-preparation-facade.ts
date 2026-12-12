import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, type Observable, of, switchMap, type Subscription } from 'rxjs';

import { GENERATED_CONTRACT_PDF_FILENAME } from '../../../core/configs/admin-contract-templates.config';
import { hasCompleteConfiguration, isContractLabel } from '../../../core/domain/client-contracts/contract-template-validation';
import type { IPdfPreview, IPdfPreviewResult } from '../../../core/interfaces/i-pdf';
import { AdminStaffingRealizationRead } from '../../../core/reads/staffing/admin-staffing-realization-read';
import { AdminContractAgreements } from '../../../core/services/admin-contract-templates/admin-contract-agreements';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import { ContractPdfGenerator } from '../../../core/services/admin-contract-templates/contract-pdf-generator';
import { Platform } from '../../../core/services/platform/platform';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ContractAgreementDetails, ContractAgreementEdit, ContractSeries } from '../../../core/types/contract-agreement';
import type { ContractPdfFieldError, ContractPdfFillResult, VerifiedContractTemplate } from '../../../core/types/contract-pdf';
import type { ContractGenerationState, ContractPreparationLoadState } from '../../../core/types/contract-preparation-state';
import type { ContractTemplate } from '../../../core/types/contract-template';
import type { ContractFormSubmission, ContractTemplateConfiguration, ContractValueIssue } from '../../../core/types/contract-template-configuration';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractAgreementSave } from './contract-agreement-save';
import { contractAccessError, contractSectionError } from './contract-section-errors';
import { ContractTemplatesFacade } from './contract-templates-facade';

function labelGenerationIssues<T extends ContractValueIssue | ContractPdfFieldError>(
  issues: readonly T[], config: ContractTemplateConfiguration | null,
) {
  if (!config) return null;
  const fields = new Map(config.fields.map(({ id, label }) => [id, label]));
  const groups = new Map(config.groups?.map(({ id, label }) => [id, label]));
  const labelled: (T & { label: string })[] = [];
  for (const issue of issues) {
    const label = 'fieldId' in issue ? fields.get(issue.fieldId) : groups.get(issue.groupId);
    if (!isContractLabel(label)) return null;
    labelled.push({ ...issue, label });
  }
  return labelled;
}

@Injectable()
export class ContractPreparationFacade {
  private readonly catalog = inject(ContractTemplatesFacade);
  private readonly templates = inject(AdminContractTemplates);
  private readonly api = inject(AdminContractAgreements);
  readonly save = inject(ContractAgreementSave);
  private readonly generator = inject(ContractPdfGenerator);
  private readonly staffing = inject(AdminStaffingRealizationRead);
  private readonly platform = inject(Platform);
  private readonly toast = inject(UiToast);
  private readonly i18n = createAdminContractTemplatesI18n();
  private readonly destroyRef = inject(DestroyRef);
  private loadRequest?: Subscription;
  private generationRequest?: Subscription;

  private readonly loadState = signal<ContractPreparationLoadState>({ status: 'idle' });
  private readonly generationState = signal<ContractGenerationState>({ status: 'idle' });
  private readonly documentId = signal<string | null>(null);
  private readonly activePreview = signal<IPdfPreview | null>(null);
  private readonly viewerResult = signal<IPdfPreviewResult | null>(null);

  readonly template = this.loadState.asReadonly();
  readonly generation = this.generationState.asReadonly();
  readonly editId = this.documentId.asReadonly();
  readonly edit = computed(() => {
    const template = this.template();
    return template.status === 'ready' ? template.edit : null;
  });
  readonly contractNumber = computed(() => this.edit()?.contract_number ?? this.i18n.agreement().draftNumber);
  readonly contextLocked = computed(() => this.save.state().status !== 'idle');
  readonly preview = this.activePreview.asReadonly();
  readonly previewResult = this.viewerResult.asReadonly();
  readonly previewAccepted = computed(() => this.generation().status === 'filled' &&
    !this.preview() && this.previewResult()?.status === 'rendered');
  readonly generating = computed(() => this.generation().status === 'generating');
  readonly busy = computed(() => this.template().status === 'loading' || this.generating());

  constructor() {
    this.destroyRef.onDestroy(() => this.stopGeneration());
  }

  load(family: string | null, available: readonly ContractTemplate[] | null): void {
    if (this.destroyRef.destroyed || !this.platform.isBrowser || this.contextLocked() || this.editId()) return;
    this.loadRequest?.unsubscribe();
    this.invalidate();
    if (family === null || available === null) {
      this.loadState.set({ status: 'idle' });
      return;
    }
    const template = available.find((row) => row.family === family && row.status === 'active');
    if (!template) {
      this.loadState.set({ status: 'no-active-template' });
      return;
    }
    this.startLoad(this.templates.loadTemplate(template, 'generator').pipe(
      switchMap((snapshot) => snapshot.pages && hasCompleteConfiguration(snapshot.revision.configuration, snapshot.pages)
        ? this.readSections(snapshot)
        : of<ContractPreparationLoadState>({ status: 'invalid-configuration' })),
    ));
  }

  openEdit(id: string): void {
    if (!this.platform.isBrowser || this.save.blocksExit()) return;
    this.reset();
    this.documentId.set(id);
    this.startLoad(this.api.readEdit(id).pipe(
      switchMap(({ snapshot, edit }) => hasCompleteConfiguration(snapshot.revision.configuration, snapshot.pages)
        ? this.readSections(snapshot, edit)
        : of<ContractPreparationLoadState>({ status: 'invalid-configuration' })),
    ));
  }

  reset(): void {
    if (this.save.blocksExit()) return;
    this.loadRequest?.unsubscribe();
    this.save.reset();
    this.invalidate();
    this.documentId.set(null);
    this.loadState.set({ status: 'idle' });
  }

  reload(): void {
    const id = this.editId();
    if (id) return this.openEdit(id);
    if (this.save.blocksExit()) return;
    this.reset();
    this.catalog.refresh();
  }

  retrySections(): void {
    const current = this.template();
    if (current.status !== 'sections-failed' || this.contextLocked()) return;
    if (current.error === 'concurrentModification' || current.error === 'templateNotFound') {
      this.reload();
      return;
    }
    this.loadRequest?.unsubscribe();
    this.startLoad(this.readSections(current.snapshot, current.edit));
  }

  private startLoad(request: Observable<ContractPreparationLoadState>): void {
    this.loadState.set({ status: 'loading' });
    this.loadRequest = request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (state) => this.loadState.set(state),
      error: (error: unknown) => this.loadState.set({ status: 'load-failed', accessError: contractAccessError(error) }),
    });
  }

  private readSections(snapshot: VerifiedContractTemplate, edit: ContractAgreementEdit | null = null): Observable<ContractPreparationLoadState> {
    return this.templates.getFormSections(snapshot.revision, edit
      ? { mode: 'edit', document_id: edit.document_id } : { mode: 'generator', document_id: null }).pipe(
      map(({ sections }): ContractPreparationLoadState => ({ status: 'ready', snapshot, edit, sections })),
      catchError((error: unknown) => of<ContractPreparationLoadState>({
        status: 'sections-failed', snapshot, edit, error: contractSectionError(error),
      })),
    );
  }

  generate(snapshot: VerifiedContractTemplate, submission: ContractFormSubmission): void {
    if (this.destroyRef.destroyed || !this.platform.isBrowser || this.contextLocked() || this.preview() || this.generating()) return;
    const current = this.generation();
    if (current.status === 'filled' && current.snapshot === snapshot) {
      this.openPreview(current.pdf);
      return;
    }
    this.invalidate();
    this.generationState.set({ status: 'generating' });
    this.generationRequest = this.generator.generate(snapshot, submission.render, this.contractNumber()).subscribe({
      next: (result) => this.acceptGeneration(result, snapshot, submission),
      error: () => this.failGeneration('generationFailed'),
    });
  }

  private acceptGeneration(result: ContractPdfFillResult, snapshot: VerifiedContractTemplate, submission: ContractFormSubmission): void {
    if (result.status === 'missing-data' || result.status === 'invalid-layout') {
      this.generationState.set(result);
      return;
    }
    if (result.status === 'invalid-values') {
      const issues = labelGenerationIssues(result.issues, snapshot.revision.configuration);
      if (!issues) return this.failGeneration('generationFailed');
      this.generationState.set({ status: result.status, issues });
      return;
    }
    if (result.status === 'invalid-fields') {
      const errors = labelGenerationIssues(result.errors, snapshot.revision.configuration);
      if (!errors) return this.failGeneration('generationFailed');
      this.generationState.set({ status: result.status, errors });
      return;
    }
    const { pdf } = result;
    this.generationState.set({ status: 'filled', pdf, snapshot, ...submission });
    this.openPreview(pdf);
  }

  invalidate(): void {
    if (this.contextLocked()) return;
    this.stopGeneration();
    this.viewerResult.set(null);
    this.generationState.set({ status: 'idle' });
  }

  private stopGeneration(): void {
    this.generationRequest?.unsubscribe();
    this.generationRequest = undefined;
    this.closePreview();
  }

  private openPreview(pdf: Blob): void {
    this.viewerResult.set(null);
    try {
      const title = this.contractNumber() + ' - ' + GENERATED_CONTRACT_PDF_FILENAME;
      this.activePreview.set({ url: URL.createObjectURL(pdf), title });
    } catch {
      this.failGeneration('previewFailed');
    }
  }

  private failGeneration(error: Extract<ContractGenerationState, { status: 'failed' }>['error']): void {
    this.generationState.set({ status: 'failed', error });
    this.toast.danger({ summary: this.i18n.preparation()[error] });
  }

  recordPreviewResult(result: IPdfPreviewResult): void {
    if (this.activePreview()?.url === result.url) this.viewerResult.set(result);
  }

  closePreview(): void {
    const preview = this.preview();
    if (preview === null) return;
    this.activePreview.set(null);
    URL.revokeObjectURL(preview.url);
  }

  readAgreementOptions() {
    return forkJoin({
      counterparties: this.api.listCounterparties(),
      realizations: this.staffing.getList(),
    });
  }

  saveAgreement(details: ContractAgreementDetails, series: ContractSeries): void {
    const result = this.generation();
    const template = this.template();
    if (result.status !== 'filled' || template.status !== 'ready' || template.snapshot !== result.snapshot ||
      !this.previewAccepted()) return;
    this.save.start(result, template.edit, details, series);
  }
}
