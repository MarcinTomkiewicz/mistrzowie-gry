import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Subscription } from 'rxjs';

import type { IPdfPreview, IPdfPreviewResult } from '../../../core/interfaces/i-pdf';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import { Platform } from '../../../core/services/platform/platform';
import type { ContractPdfFillResult, VerifiedContractTemplate } from '../../../core/types/contract-pdf';
import type { ContractGenerationState, ContractPreparationLoadState } from '../../../core/types/contract-preparation-state';
import type { ContractValues } from '../../../core/types/contract-template-configuration';
import type { ContractTemplate } from '../../../core/types/contract-template';
import { edgeAccessErrorKey } from '../../../core/utils/edge-function-error-mapping';
import { hasCompleteConfiguration } from '../../../core/domain/client-contracts/contract-template-validation';

@Injectable()
export class ContractPreparationFacade {
  private readonly templates = inject(AdminContractTemplates);
  private readonly platform = inject(Platform);
  private readonly destroyRef = inject(DestroyRef);
  private loadRequest?: Subscription;
  private generationRequest?: Subscription;

  private readonly loadState = signal<ContractPreparationLoadState>({ status: 'idle' });
  private readonly generationState = signal<ContractGenerationState>({ status: 'idle' });
  private readonly activePreview = signal<IPdfPreview | null>(null);
  private readonly viewerResult = signal<IPdfPreviewResult | null>(null);

  readonly template = this.loadState.asReadonly();
  readonly generation = this.generationState.asReadonly();
  readonly preview = this.activePreview.asReadonly();
  readonly previewResult = this.viewerResult.asReadonly();
  readonly generating = computed(() => this.generation().status === 'generating');
  readonly busy = computed(() => this.template().status === 'loading' || this.generating());

  constructor() {
    this.destroyRef.onDestroy(() => this.invalidate());
  }

  load(family: string | null, available: readonly ContractTemplate[] | null): void {
    if (this.destroyRef.destroyed || !this.platform.isBrowser) return;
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
      next: (snapshot) => this.loadState.set(
        snapshot.pages && hasCompleteConfiguration(snapshot.revision.configuration, snapshot.pages)
          ? { status: 'ready', snapshot } : { status: 'invalid-configuration' },
      ),
      error: (error: unknown) => this.loadState.set({ status: 'load-failed', accessError: edgeAccessErrorKey(error) }),
    });
  }

  generate(snapshot: VerifiedContractTemplate, values: ContractValues): void {
    if (this.destroyRef.destroyed || !this.platform.isBrowser || this.preview() || this.generating()) return;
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
    this.generationRequest?.unsubscribe();
    this.generationRequest = undefined;
    this.closePreview();
    this.viewerResult.set(null);
    this.generationState.set({ status: 'idle' });
  }

  private openPreview(pdf: Blob): void {
    this.viewerResult.set(null);
    try {
      this.activePreview.set({ url: URL.createObjectURL(pdf), title: 'umowa.pdf' });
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

  download(): void {
    const result = this.generation();
    if (result.status === 'filled' && result.snapshot.revision.status === 'active') {
      this.platform.downloadBlob(result.pdf, 'umowa.pdf');
    }
  }
}
