import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { type AbstractControl, FormControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, defer, EMPTY, finalize, ignoreElements, map, type Observable, of, type Subscription, switchMap, tap } from 'rxjs';

import {
  matchesContractSectionTarget, sameContractSectionSource,
} from '../../../core/domain/client-contracts/contract-form-sections';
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
import { setControlEnabled } from '../../../core/utils/form-controls';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractSectionsController } from './contract-sections-controller';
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
  readonly sections = inject(ContractSectionsController);

  private loading?: Subscription;
  readonly loaded = signal<CatalogContractTemplate | null>(null);
  readonly form = createContractConfigurationForm();
  private readonly formRevision = signal<number | null>(null);
  readonly draft = computed(() => this.formRevision() === null ? null : mapContractConfigurationForm(this.form));
  readonly pending = signal(false);
  readonly sourceError = signal<'sessionExpired' | 'accessDenied' | 'readFailed' | null>(null);
  readonly writeIssue = signal<DraftWriteIssue | null>(null);
  readonly remote = computed(() => this.writeIssue()?.remote ?? null);
  readonly reconciling = computed(() => {
    const kind = this.writeIssue()?.kind;
    return kind === 'revisionConflict' || kind === 'reconciliation';
  });
  private readonly ready = computed(() => !this.pending() && !this.sourceError() && !this.reconciling());

  readonly familyChanged = computed(() => {
    const remote = this.remote();
    return remote !== null && remote.family !== this.loaded()?.revision.family;
  });
  readonly editable = computed(() => !this.familyChanged() && this.loaded()?.revision.status === 'staged' &&
    (this.remote() === null || this.remote()?.status === 'staged'));
  private readonly configurationDirty = computed(() => {
    const state = this.loaded();
    const draft = this.draft();
    if (!state || !draft) return false;
    return !equalJson(draft, this.toDraft(state));
  });
  readonly structural = computed(() => this.draft() !== null && this.form.valid);
  readonly issues = computed(() => getConfigurationIssues(this.draft() ?? { pages: [], fields: [], placements: [] }));
  readonly dirty = computed(() => this.configurationDirty() || this.sections.dirty());
  readonly canWrite = computed(() => this.editable() && this.ready() && !this.sections.dirty());
  readonly canSaveConfiguration = computed(() => this.canWrite() && this.structural() &&
    !equalJson(this.draft(), this.loaded()?.revision.configuration));
  readonly canEditSections = computed(() => this.ready() && !this.configurationDirty() &&
    !!this.sections.state()?.canEditSections && !this.sections.review());
  readonly sectionRetryNeedsSource = computed(() => {
    const error = this.sections.readError();
    return error === 'concurrentModification' || error === 'invalidResponse';
  });
  readonly exampleSource = computed(() => {
    const snapshot = this.loaded();
    const source = this.sections.confirmed();
    if (!snapshot?.pages || !source || !matchesContractSectionTarget(source, snapshot.revision) ||
      !hasCompleteConfiguration(snapshot.revision.configuration, snapshot.pages)) return null;
    return { source, configuration: snapshot.revision.configuration };
  }, { equal: (a, b) => a === b || (!!a && !!b && sameContractSectionSource(a.source, b.source)) });
  readonly canPreview = computed(() => this.ready() && !!this.exampleSource() && !!this.sections.state() && !this.dirty());
  readonly activationPreview = computed(() => {
    const generated = this.generation.generation();
    const preview = this.generation.previewResult();
    return this.editable() && this.canPreview() && !this.generation.preview() &&
      generated.status === 'filled' && generated.snapshot === this.loaded() &&
      preview?.status === 'rendered' ? preview : null;
  });

  constructor() {
    effect(() => setControlEnabled(this.form.controls.contractNumberFieldId, this.canWrite()));
    effect(() => setControlEnabled(this.sections.form, this.canEditSections()));
  }

  load(template: ContractTemplate): void {
    this.loading?.unsubscribe();
    if (this.pending()) return;
    this.sourceError.set(null);
    this.loading = this.run(() => this.api.loadTemplate(template, 'catalog').pipe(
      switchMap((state) => this.accept(state)),
    ), (error) => this.failSource(error)).subscribe();
  }

  saveSections(): void {
    const snapshot = this.loaded();
    if (!snapshot || !this.canEditSections() || !this.sections.canSave()) return;
    this.run(() => this.sections.save(snapshot.revision), () => this.reconcileSections(snapshot)).subscribe();
  }

  retrySections(): void {
    const snapshot = this.loaded();
    if (!snapshot || this.pending() || (!this.sections.readError() && !this.sourceError())) return;
    this.run(() => this.sourceError() || this.sectionRetryNeedsSource()
      ? this.reconcileSections(snapshot)
      : this.sections.load(snapshot.revision, !!this.sections.review()), () => EMPTY).subscribe();
  }

  private failSource(error: unknown): Observable<never> {
    this.sourceError.set(edgeAccessErrorKey(error) ?? 'readFailed');
    return EMPTY;
  }

  private reconcileSections(snapshot: CatalogContractTemplate): Observable<never> {
    this.sourceError.set(null);
    return this.api.readCurrentRevision(snapshot.revision).pipe(
      catchError((error: unknown) => this.failSource(error)),
      switchMap((revision) => {
        const preserve = !!this.sections.review();
        if (equalJson(revision, snapshot.revision)) return this.sections.load(snapshot.revision, preserve);
        this.catalog.refresh();
        return this.accept(revision.status === 'retired'
          ? { original_filename: snapshot.original_filename, revision } : { ...snapshot, revision }, preserve);
      }),
      ignoreElements(),
    );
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
    const draft = this.draft();
    if (!draft || !this.canSaveConfiguration()) return;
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
      return this.accept({ ...snapshot, revision }).pipe(map(() => revision));
    })));
  }

  keepDraft(): void {
    const remote = this.remote();
    const snapshot = this.loaded();
    if (this.sections.dirty() || !remote || remote.status !== 'staged' || !snapshot?.pdfBytes || this.pending() || this.familyChanged()) return;
    this.loaded.set({ ...snapshot, revision: remote });
    this.writeIssue.set(null);
    this.run(() => this.sections.load(remote), () => EMPTY).subscribe();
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

  private accept(state: CatalogContractTemplate, preserveSections = false) {
    this.loaded.set(state);
    resetContractConfigurationForm(this.form, this.toDraft(state));
    this.publishForm();
    this.writeIssue.set(null);
    return this.sections.load(state.revision, preserveSections);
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
