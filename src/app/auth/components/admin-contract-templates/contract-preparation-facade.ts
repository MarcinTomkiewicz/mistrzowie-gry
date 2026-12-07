import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { defer, EMPTY, filter, forkJoin, map, of, tap, type Subscription } from 'rxjs';

import { GENERATED_CONTRACT_PDF_FILENAME } from '../../../core/configs/admin-contract-templates.config';
import type { IPdfPreview, IPdfPreviewResult } from '../../../core/interfaces/i-pdf';
import { AdminStaffingRealizationRead } from '../../../core/reads/staffing/admin-staffing-realization-read';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import { Platform } from '../../../core/services/platform/platform';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ContractPdfFillResult, VerifiedContractTemplate } from '../../../core/types/contract-pdf';
import type { ContractAgreementMetadata, ContractPartySnapshot } from '../../../core/types/contract-agreement';
import type { ContractAgreementSaveState, ContractGenerationState, ContractPreparationLoadState } from '../../../core/types/contract-preparation-state';
import { EdgeFunctionError } from '../../../core/types/edge-function-error';
import type { ContractValues } from '../../../core/types/contract-template-configuration';
import type { ContractTemplate } from '../../../core/types/contract-template';
import { edgeAccessErrorKey, isEdgeMutationResultUncertain } from '../../../core/utils/edge-function-error-mapping';
import { hasCompleteConfiguration } from '../../../core/domain/client-contracts/contract-template-validation';
import { supportsContractGeneration } from '../../../core/domain/client-contracts/contract-runtime-support';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';

@Injectable()
export class ContractPreparationFacade {
  private readonly templates = inject(AdminContractTemplates);
  private readonly staffing = inject(AdminStaffingRealizationRead);
  private readonly platform = inject(Platform);
  private readonly toast = inject(UiToast);
  private readonly i18n = createAdminContractTemplatesI18n();
  private readonly destroyRef = inject(DestroyRef);
  private loadRequest?: Subscription;
  private generationRequest?: Subscription;

  private readonly loadState = signal<ContractPreparationLoadState>({ status: 'idle' });
  private readonly generationState = signal<ContractGenerationState>({ status: 'idle' });
  private readonly agreementState = signal<ContractAgreementSaveState>({ status: 'idle' });
  private readonly activePreview = signal<IPdfPreview | null>(null);
  private readonly viewerResult = signal<IPdfPreviewResult | null>(null);

  readonly template = this.loadState.asReadonly();
  readonly generation = this.generationState.asReadonly();
  readonly agreement = this.agreementState.asReadonly();
  readonly contextLocked = computed(() => {
    const { status } = this.agreement();
    return status === 'saving' || status === 'unknown';
  });
  readonly preview = this.activePreview.asReadonly();
  readonly previewResult = this.viewerResult.asReadonly();
  readonly generating = computed(() => this.generation().status === 'generating');
  readonly busy = computed(() => this.template().status === 'loading' || this.generating());

  constructor() {
    this.destroyRef.onDestroy(() => this.stopGeneration());
  }

  load(family: string | null, available: readonly ContractTemplate[] | null): void {
    if (this.destroyRef.destroyed || !this.platform.isBrowser || this.contextLocked()) return;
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
    this.loadState.set({ status: 'loading' });
    this.loadRequest = this.templates.loadTemplate(template, 'generator').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (snapshot) => {
        const config = snapshot.revision.configuration;
        if (config && !supportsContractGeneration(config)) this.loadState.set({ status: 'unsupported-configuration' });
        else if (snapshot.pages && hasCompleteConfiguration(config, snapshot.pages)) this.loadState.set({ status: 'ready', snapshot });
        else this.loadState.set({ status: 'invalid-configuration' });
      },
      error: (error: unknown) => this.loadState.set({ status: 'load-failed', accessError: edgeAccessErrorKey(error) }),
    });
  }

  generate(snapshot: VerifiedContractTemplate, values: ContractValues): void {
    if (this.destroyRef.destroyed || !this.platform.isBrowser || this.contextLocked() || this.preview() || this.generating()) return;
    const current = this.generation();
    if (current.status === 'filled' && current.snapshot === snapshot) {
      this.openPreview(current.pdf);
      return;
    }
    this.invalidate();
    this.generationState.set({ status: 'generating' });
    this.generationRequest = this.templates.generatePdf(snapshot, values).subscribe({
      next: (result) => this.acceptGeneration(result, snapshot),
      error: () => this.generationState.set({ status: 'failed' }),
    });
  }

  private acceptGeneration(result: ContractPdfFillResult, snapshot: VerifiedContractTemplate): void {
    if (result.status === 'missing-data') {
      this.generationState.set(result);
      return;
    }
    if (result.status === 'invalid-values') {
      const config = snapshot.revision.configuration;
      const labels = new Map([...(config?.fields ?? []), ...(config?.groups ?? [])].map(({ id, label }) => [id, label]));
      this.generationState.set({
        status: result.status,
        issues: result.issues.map((issue) => {
          const id = issue.kind === 'field' ? issue.fieldId : issue.groupId;
          return { ...issue, label: labels.get(id) ?? id };
        }),
      });
      return;
    }
    if (result.status === 'invalid-fields') {
      const labels = new Map(snapshot.revision.configuration?.fields.map(({ id, label }) => [id, label]));
      this.generationState.set({
        status: 'invalid-fields',
        errors: result.errors.map((error) => ({ ...error, label: labels.get(error.fieldId) ?? error.fieldId })),
      });
      return;
    }
    const { pdf } = result;
    this.generationState.set({ status: 'filled', pdf, snapshot });
    this.openPreview(pdf);
  }

  invalidate(): void {
    if (this.contextLocked()) return;
    this.stopGeneration();
    this.viewerResult.set(null);
    this.generationState.set({ status: 'idle' });
    this.agreementState.set({ status: 'idle' });
  }

  private stopGeneration(): void {
    this.generationRequest?.unsubscribe();
    this.generationRequest = undefined;
    this.closePreview();
  }

  private openPreview(pdf: Blob): void {
    this.viewerResult.set(null);
    try {
      this.activePreview.set({ url: URL.createObjectURL(pdf), title: GENERATED_CONTRACT_PDF_FILENAME });
    } catch {
      this.generationState.set({ status: 'failed' });
    }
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
      counterparties: this.templates.listCounterparties(),
      realizations: this.staffing.getList(),
    });
  }

  saveAgreement(metadata: ContractPartySnapshot & Pick<ContractAgreementMetadata, 'counterparty_id' | 'staffing_realization_id'>): void {
    const result = this.generation();
    const status = this.agreement().status;
    if (result.status !== 'filled' || result.snapshot.revision.status !== 'active' ||
      (status !== 'idle' && status !== 'failed')) return;

    const copy = this.i18n.agreement();
    const accessErrors = this.i18n.errors();
    this.agreementState.set({ status: 'saving' });
    // The Edge invocation may commit after the view is destroyed. Observe its result independently.
    defer(() => this.templates.saveAgreement(result.pdf, {
      ...metadata,
      template_id: result.snapshot.revision.template_id,
      session_reservation_id: null,
      customer_entitlement_id: null,
    })).subscribe({
      next: ({ download_filename }) => {
        this.agreementState.set({ status: 'saved', filename: download_filename });
        this.toast.success({ summary: copy.saved, detail: download_filename });
      },
      error: (error: unknown) => {
        const failure = this.agreementFailure(error, metadata.party_label);
        this.agreementState.set(failure);
        if (failure.status === 'unknown') {
          this.toast.danger({ summary: copy.saveUnknown, detail: failure.requestId ? copy.requestId + ' ' + failure.requestId : undefined });
        } else {
          const key = failure.error;
          this.toast.danger({ summary: key === 'sessionExpired' || key === 'accessDenied' ? accessErrors[key] : copy[key] });
        }
      },
    });
  }

  acknowledgeUnknownSave(): void {
    if (this.agreement().status === 'unknown') this.agreementState.set({ status: 'idle' });
  }

  download(partyLabel: string) {
    const result = this.generation();
    if (result.status !== 'filled' || result.snapshot.revision.status !== 'active') return EMPTY;
    const agreement = this.agreement();
    const filename = agreement.status === 'saved'
      ? of(agreement.filename)
      : this.templates.getAgreementFilename(agreement.status === 'unknown' ? agreement.partyLabel : partyLabel)
        .pipe(map((row) => row.download_filename));
    return filename.pipe(
      filter(() => result === this.generation()),
      tap((name) => this.platform.downloadBlob(result.pdf, name)),
    );
  }

  private agreementFailure(
    error: unknown,
    partyLabel: string,
  ): Extract<ContractAgreementSaveState, { status: 'failed' | 'unknown' }> {
    const accessError = edgeAccessErrorKey(error);
    if (accessError) return { status: 'failed', error: accessError };
    if (error instanceof EdgeFunctionError && (error.code === 'UPLOAD_FAILED' || !isEdgeMutationResultUncertain(error))) {
      switch (error.code) {
        case 'CONFLICT': return { status: 'failed', error: 'saveConflict' };
        case 'NOT_FOUND': return { status: 'failed', error: 'saveNotFound' };
        case 'VALIDATION_FAILED': return { status: 'failed', error: 'saveInvalid' };
        case 'UPLOAD_FAILED': return { status: 'failed', error: 'saveFailed' };
      }
    }
    return { status: 'unknown', requestId: error instanceof EdgeFunctionError ? error.reason : null, partyLabel };
  }
}
