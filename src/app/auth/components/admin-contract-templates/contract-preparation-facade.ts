import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
  type Signal,
} from '@angular/core';
import { forkJoin, map, switchMap, type Subscription } from 'rxjs';

import { GENERATED_CONTRACT_PDF_FILENAME } from '../../../core/configs/admin-contract-templates.config';
import { contractGenerationResult } from '../../../core/domain/client-contracts/contract-generation-result';
import type {
  IPdfPreview,
  IPdfPreviewResult,
} from '../../../core/interfaces/i-pdf';
import { AdminStaffingRealizationRead } from '../../../core/reads/staffing/admin-staffing-realization-read';
import { AdminContractAgreements } from '../../../core/services/admin-contract-templates/admin-contract-agreements';
import { ContractPdfGenerator } from '../../../core/services/admin-contract-templates/contract-pdf-generator';
import { Platform } from '../../../core/services/platform/platform';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type {
  ContractAgreementDetails,
  ContractSeries,
} from '../../../core/types/contract-agreement';
import type { ContractFormSectionsState } from '../../../core/types/contract-form-sections';
import type { VerifiedContractTemplate } from '../../../core/types/contract-pdf';
import type { ContractGenerationState } from '../../../core/types/contract-preparation-state';
import type { ContractPreparationContext } from '../../../core/types/contract-preparation-selection';
import type { ContractFamilyContextSnapshot } from '../../../core/types/contract-template-catalog-state';
import type { ContractFormSubmission } from '../../../core/types/contract-template-configuration';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractAgreementSave } from './contract-agreement-save';
import { injectContractPreparationRead } from './contract-preparation-read';
import { ContractTemplatesFacade } from './contract-templates-facade';

@Injectable()
export class ContractPreparationFacade {
  private readonly catalog = inject(ContractTemplatesFacade);
  private readonly source = injectContractPreparationRead();
  private example?: Signal<ContractFormSectionsState | null>;
  private readonly api = inject(AdminContractAgreements);
  readonly save = inject(ContractAgreementSave);
  private readonly generator = inject(ContractPdfGenerator);
  private readonly staffing = inject(AdminStaffingRealizationRead);
  private readonly platform = inject(Platform);
  private readonly toast = inject(UiToast);
  private readonly i18n = createAdminContractTemplatesI18n();
  private readonly destroyRef = inject(DestroyRef);
  private generationRequest?: Subscription;

  private readonly generationState = signal<ContractGenerationState>({
    status: 'idle',
  });
  private readonly documentId = signal<string | null>(null);
  private readonly activePreview = signal<IPdfPreview | null>(null);
  private readonly viewerResult = signal<IPdfPreviewResult | null>(null);

  readonly template = this.source.template;
  readonly generation = this.generationState.asReadonly();
  readonly editId = this.documentId.asReadonly();
  readonly edit = computed(() => {
    const template = this.template();
    return template.status === 'ready' ? template.edit : null;
  });
  readonly contractNumber = computed(
    () => this.edit()?.contract_number ?? this.i18n.agreement().draftNumber,
  );
  readonly contextLocked = computed(() => this.save.state().status !== 'idle');
  readonly preview = this.activePreview.asReadonly();
  readonly previewResult = this.viewerResult.asReadonly();
  readonly previewAccepted = computed(
    () =>
      this.generation().status === 'filled' &&
      !this.preview() &&
      this.previewResult()?.status === 'rendered',
  );
  readonly generating = computed(
    () => this.generation().status === 'generating',
  );
  readonly busy = computed(
    () => this.template().status === 'loading' || this.generating(),
  );

  constructor() {
    this.destroyRef.onDestroy(() => this.stopGeneration());
  }

  bindExample(confirmed: Signal<ContractFormSectionsState | null>): void {
    this.example = confirmed;
    effect((onCleanup) => {
      if (!confirmed() || this.catalog.loading() || this.catalog.loadFailed())
        return;
      this.catalog.templates();
      this.catalog.families();
      onCleanup(() => this.invalidate());
    });
  }

  load(
    selected: ContractPreparationContext | null,
    families: ContractFamilyContextSnapshot | null,
  ): void {
    if (
      this.destroyRef.destroyed ||
      !this.platform.isBrowser ||
      this.contextLocked() ||
      this.editId()
    )
      return;
    this.invalidate();
    if (selected && families) this.source.select(selected, families);
    else this.source.clear();
  }

  openEdit(id: string): void {
    if (!this.platform.isBrowser || this.save.blocksExit()) return;
    this.reset();
    this.documentId.set(id);
    this.source.openEdit(id);
  }

  reset(): void {
    if (this.save.blocksExit()) return;
    this.source.clear();
    this.save.reset();
    this.invalidate();
    this.documentId.set(null);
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
    if (
      current.error === 'concurrentModification' ||
      current.error === 'templateNotFound'
    ) {
      this.reload();
      return;
    }
    this.source.retrySections(current);
  }

  generate(
    snapshot: VerifiedContractTemplate,
    submission: ContractFormSubmission,
  ): void {
    if (
      this.destroyRef.destroyed ||
      !this.platform.isBrowser ||
      this.contextLocked() ||
      this.preview() ||
      this.generating()
    )
      return;
    const current = this.generation();
    if (
      current.status === 'filled' &&
      current.snapshot === snapshot &&
      this.template().status === 'ready'
    ) {
      this.openPreview(current.pdf);
      return;
    }
    this.invalidate();
    this.generationState.set({ status: 'generating' });
    this.generationRequest = this.source
      .previewContext(snapshot, this.example)
      .pipe(
        switchMap((context) =>
          this.generator
            .generate(snapshot, submission.render, this.contractNumber())
            .pipe(
              map((result) =>
                contractGenerationResult(result, snapshot, submission, context),
              ),
            ),
        ),
      )
      .subscribe({
        next: (result) => {
          if (!result) return this.failGeneration('generationFailed');
          this.generationState.set(result);
          if (result.status === 'filled') this.openPreview(result.pdf);
        },
        error: () =>
          this.failGeneration(
            this.template().status === 'idle'
              ? 'previewFailed'
              : 'generationFailed',
          ),
      });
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
      const title =
        this.contractNumber() + ' - ' + GENERATED_CONTRACT_PDF_FILENAME;
      this.activePreview.set({ url: URL.createObjectURL(pdf), title });
    } catch {
      this.failGeneration('previewFailed');
    }
  }

  private failGeneration(
    error: Extract<ContractGenerationState, { status: 'failed' }>['error'],
  ): void {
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

  saveAgreement(
    details: ContractAgreementDetails,
    series: ContractSeries,
  ): void {
    const result = this.generation();
    const template = this.template();
    if (
      result.status !== 'filled' ||
      template.status !== 'ready' ||
      template.snapshot !== result.snapshot ||
      template.context !== result.context ||
      !this.previewAccepted()
    )
      return;
    this.save.start(result, template.edit, details, series);
  }
}
