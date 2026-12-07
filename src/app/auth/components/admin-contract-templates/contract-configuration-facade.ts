import { computed, DestroyRef, inject, Injectable, signal, untracked } from '@angular/core';
import { type AbstractControl, FormControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, defer, EMPTY, finalize, ignoreElements, type Observable, of, switchMap, tap } from 'rxjs';

import { supportsContractGeneration } from '../../../core/domain/client-contracts/contract-runtime-support';
import {
  equalJson, getConfigurationIssues, hasCompleteConfiguration,
} from '../../../core/domain/client-contracts/contract-template-validation';
import {
  createContractConfigurationForm, mapContractConfigurationForm, patchContractConfigurationForm, resetContractConfigurationForm,
} from '../../../core/factories/contract-configuration-form.factory';
import type { IPdfPreviewResult } from '../../../core/interfaces/i-pdf';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import type { CatalogContractTemplate, VerifiedContractTemplate } from '../../../core/types/contract-pdf';
import type { ContractConfiguration, ContractTemplate } from '../../../core/types/contract-template';
import type { ContractTemplateConfiguration } from '../../../core/types/contract-template-configuration';
import { EdgeFunctionError } from '../../../core/types/edge-function-error';
import { edgeAccessErrorKey, isEdgeMutationResultUncertain } from '../../../core/utils/edge-function-error-mapping';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractTemplatesFacade } from './contract-templates-facade';

type DraftWriteIssue = {
  kind: 'sourceUnavailable' | 'copyPageMismatch' | 'revisionConflict' | 'reconciliation' |
    'writeFailed' | 'validationFailed' | 'sessionExpired' | 'accessDenied';
  remote: ContractConfiguration | null;
};

@Injectable()
export class ContractConfigurationFacade {
  private readonly api = inject(AdminContractTemplates);
  private readonly catalog = inject(ContractTemplatesFacade);
  private readonly destroyRef = inject(DestroyRef);
  readonly generation = inject(ContractPreparationFacade);

  readonly loaded = signal<CatalogContractTemplate | null>(null);
  readonly form = createContractConfigurationForm();
  private readonly formRevision = signal<number | null>(null);
  readonly draft = computed(() => this.formRevision() === null ? null : mapContractConfigurationForm(this.form));
  readonly pending = signal(false);
  readonly readFailed = signal(false);
  readonly writeIssue = signal<DraftWriteIssue | null>(null);
  readonly remote = computed(() => this.writeIssue()?.remote ?? null);
  readonly reconciling = computed(() => {
    const kind = this.writeIssue()?.kind;
    return kind === 'revisionConflict' || kind === 'reconciliation';
  });
  private readonly ready = computed(() => !this.pending() && !this.readFailed() && !this.reconciling());

  readonly familyChanged = computed(() => {
    const remote = this.remote();
    return remote !== null && remote.family !== this.loaded()?.revision.family;
  });
  readonly editable = computed(() => !this.familyChanged() && this.loaded()?.revision.status === 'staged' &&
    (this.remote() === null || this.remote()?.status === 'staged'));
  readonly dirty = computed(() => {
    const state = this.loaded();
    const draft = this.draft();
    if (!state || !draft) return false;
    return !equalJson(draft, this.toDraft(state));
  });
  readonly structural = computed(() => this.draft() !== null && this.form.valid);
  readonly unsupported = computed(() => {
    const config = this.draft();
    return config !== null && !supportsContractGeneration(config);
  });
  readonly issues = computed(() => getConfigurationIssues(this.draft() ?? { pages: [], fields: [], placements: [] }));
  readonly canWrite = computed(() => this.editable() && this.ready());
  readonly canPreview = computed(() => {
    const snapshot = this.loaded();
    return this.ready() && !this.dirty() && !this.unsupported() && !!snapshot?.pages &&
      hasCompleteConfiguration(snapshot.revision.configuration, snapshot.pages);
  });
  readonly activationPreview = computed(() => {
    const generated = this.generation.generation();
    const preview = this.generation.previewResult();
    return this.editable() && this.canPreview() && !this.generation.preview() &&
      generated.status === 'filled' && generated.snapshot === this.loaded() &&
      preview?.status === 'rendered' ? preview : null;
  });

  load(template: ContractTemplate): void {
    if (this.pending()) return;
    this.readFailed.set(false);
    this.run(() => this.api.loadTemplate(template, 'catalog').pipe(tap((state) => this.accept(state))), () => {
      this.readFailed.set(true);
      return EMPTY;
    }).subscribe();
  }

  applyFormConfiguration(draft: ContractTemplateConfiguration, retainedPlacements?: readonly number[]): boolean {
    if (!this.canWrite()) return false;
    const changed = !equalJson(this.draft(), draft);
    patchContractConfigurationForm(this.form, draft, retainedPlacements);
    if (changed) {
      this.generation.invalidate();
      this.publishForm();
    }
    return true;
  }

  rollbackFormEdit(previous: ContractTemplateConfiguration, source: AbstractControl): void {
    patchContractConfigurationForm(this.form, previous);
    if (!(source instanceof FormControl)) return;
    // A CVA can finish its own write after the synchronous form event.
    const expected: unknown = source.value;
    const snapshot = this.loaded();
    queueMicrotask(() => {
      if (this.loaded() === snapshot && source.root === this.form && Object.is(source.value, expected)) {
        source.setValue(expected, { emitEvent: false, onlySelf: true });
      }
    });
  }

  save(): void {
    if (!this.structural() || !this.form.valid) return;
    const draft = mapContractConfigurationForm(this.form);
    this.change((snapshot) => this.api.saveConfiguration(snapshot.revision, draft)).subscribe();
  }

  copy(sourceId: string): Observable<unknown> {
    return this.change(({ revision, pages }) => sourceId === revision.template_id ? EMPTY :
      this.api.readCopySource(revision, sourceId).pipe(
        catchError((error: unknown) => this.rejectWrite(error)),
        switchMap((source) => {
          if (!source) return of(null);
          if (source.configuration?.layout && !equalJson(source.configuration.pages, pages)) {
            this.writeIssue.set({ kind: 'copyPageMismatch', remote: null });
            return EMPTY;
          }
          return this.api.copyConfiguration(revision, source, pages);
        }),
      ));
  }

  activate(confirmedPreview: IPdfPreviewResult): Observable<unknown> {
    return defer(() => confirmedPreview === this.activationPreview() ? this.mutate(({ revision }) =>
      this.api.approve(revision).pipe(tap(() => this.catalog.refresh()))) : EMPTY);
  }

  private change(write: (snapshot: VerifiedContractTemplate) => Observable<ContractConfiguration | null>): Observable<unknown> {
    return this.mutate((snapshot) => write(snapshot).pipe(switchMap((revision) => {
      if (revision === null) {
        this.writeIssue.set({ kind: 'sourceUnavailable', remote: null });
        return EMPTY;
      }
      this.accept({ ...snapshot, revision });
      return of(revision);
    })));
  }

  keepDraft(): void {
    const remote = this.remote();
    const snapshot = this.loaded();
    if (!remote || remote.status !== 'staged' || !snapshot?.pdfBytes || this.pending() || this.familyChanged()) return;
    this.generation.invalidate();
    this.loaded.set({ ...snapshot, revision: remote });
    this.writeIssue.set(null);
  }

  private mutate(work: (snapshot: VerifiedContractTemplate) => Observable<unknown>): Observable<unknown> {
    return defer(() => {
      const snapshot = this.loaded();
      if (!this.canWrite() || !snapshot?.pdfBytes) return EMPTY;
      this.writeIssue.set(null);
      return this.run(() => work(snapshot), (error) => this.handleWriteFailure(snapshot.revision, error));
    });
  }

  private run(
    request: () => Observable<unknown>, onError: (error: unknown) => Observable<never>,
  ): Observable<unknown> {
    this.generation.invalidate();
    this.pending.set(true);
    return defer(request).pipe(
      catchError(onError),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.pending.set(false)),
    );
  }

  private handleWriteFailure(revision: ContractConfiguration, error: unknown): Observable<never> {
    const conflict = error instanceof EdgeFunctionError && error.status === 409;
    if (!conflict && error instanceof EdgeFunctionError && !isEdgeMutationResultUncertain(error)) {
      return this.rejectWrite(error);
    }

    const kind = conflict ? 'revisionConflict' : 'reconciliation';
    this.writeIssue.set({ kind, remote: null });
    return this.api.readCurrentRevision(revision).pipe(
      catchError(() => of(null)),
      tap((remote) => {
        this.writeIssue.set({ kind, remote });
        this.catalog.refresh();
      }),
      ignoreElements(),
    );
  }

  private rejectWrite(error: unknown): Observable<never> {
    const access = edgeAccessErrorKey(error);
    const kind = access ?? (error instanceof EdgeFunctionError && error.status === 400 ? 'validationFailed' : 'writeFailed');
    this.writeIssue.set({ kind, remote: null });
    return EMPTY;
  }

  private accept(state: CatalogContractTemplate): void {
    this.loaded.set(state);
    resetContractConfigurationForm(this.form, this.toDraft(state));
    this.publishForm();
    this.writeIssue.set(null);
  }

  private publishForm(): void {
    this.formRevision.update((current) => (current ?? 0) + 1);
    // Cache the accepted projection before the next synchronous control edit.
    untracked(this.draft);
  }

  private toDraft(state: CatalogContractTemplate): ContractTemplateConfiguration {
    const config = state.revision.configuration;
    if (!config) return { pages: state.pages ?? [], fields: [], placements: [] };
    return config.layout || !state.pages ? config : { ...config, pages: state.pages };
  }
}
