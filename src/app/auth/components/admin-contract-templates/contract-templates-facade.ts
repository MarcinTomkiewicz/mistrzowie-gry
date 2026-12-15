import { afterNextRender, computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, defer, EMPTY, filter, finalize, map, type Observable, of, switchMap, tap } from 'rxjs';

import type { IPdfPreview } from '../../../core/interfaces/i-pdf';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import { CONTRACT_TEMPLATE_PDF_PATH_PREFIX } from '../../../core/configs/admin-contract-templates.config';
import { DocumentFiles } from '../../../core/services/document-files/document-files';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ContractFamilyContextWrite } from '../../../core/types/contract-family-context';
import type { ContractFamily, ContractTemplate, ContractTemplateUpload } from '../../../core/types/contract-template';
import type {
  CatalogChange, CatalogStatus, ContractCatalogMutation, MutationReview, PendingTemplateDeletion,
  ReassignmentReview, TemplateDeletion, TemplateReassignment,
} from '../../../core/types/contract-template-catalog-state';
import { EdgeFunctionError } from '../../../core/types/edge-function-error';
import { edgeAccessErrorKey, isEdgeMutationResultUncertain } from '../../../core/utils/edge-function-error-mapping';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { contractSectionError } from './contract-section-errors';

@Injectable()
export class ContractTemplatesFacade {
  private readonly files = inject(DocumentFiles);
  private readonly confirm = inject(UiConfirm);
  private readonly api = inject(AdminContractTemplates);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly i18n = createAdminContractTemplatesI18n();

  private readonly status = signal<CatalogStatus>('initial');
  private readonly rows = signal<ContractTemplate[]>([]);
  private readonly familyRows = signal<ContractFamily[]>([]);
  private readonly operation = signal<'write' | 'file' | null>(null);
  private readonly currentPreview = signal<IPdfPreview | null>(null);
  private readonly uncertainMutation = signal<CatalogChange | null>(null);
  private readonly incompleteDeletions = signal<PendingTemplateDeletion[]>([]);
  private readonly familyRenameFailure = signal<MutationReview | null>(null);
  private readonly reassignmentState = signal<TemplateReassignment | null>(null);

  readonly templates = this.rows.asReadonly();
  readonly families = this.familyRows.asReadonly();
  readonly familiesByKey = computed(() => new Map(this.familyRows().map((family) => [family.family, family])));
  readonly renameIssue = this.familyRenameFailure.asReadonly();
  readonly saving = computed(() => this.operation() === 'write');
  readonly loading = computed(() => this.status() === 'initial' || this.status() === 'loading');
  readonly loadFailed = computed(() => this.status() === 'error');
  readonly busy = computed(() => this.loading() || this.operation() !== null);
  readonly canAct = computed(() => this.status() === 'ready' && this.operation() === null);
  readonly reassignment = this.reassignmentState.asReadonly();
  readonly assignmentContext = computed(() => {
    const change = this.reassignment();
    return this.canAct() && change?.state === 'ready' && change.snapshot.status === 'staged' ? change : null;
  });
  readonly pendingDeletions = this.incompleteDeletions.asReadonly();
  readonly preview = this.currentPreview.asReadonly();
  readonly uploadNotice = computed(() => this.uncertainMutation() === 'upload' ? this.i18n.copy().uploadUncertain : null);
  readonly familyNotice = computed(() => {
    const outcome = this.uncertainMutation();
    if (outcome === 'family') return this.i18n.editor().familyUncertain;
    return outcome === 'deleteFamily' ? this.i18n.familyDeletion().unknown : null;
  });

  constructor() {
    afterNextRender(() => this.refresh());
  }

  refresh(): void {
    if (this.status() === 'loading' || this.operation() !== null) return;
    this.readCatalog();
  }

  upload(upload: ContractTemplateUpload): Observable<void> {
    return this.mutate({ kind: 'upload' }, () => this.api.upload(upload));
  }

  createFamily(family: string, label: string): Observable<void> {
    return this.mutate({ kind: 'family' }, () => this.api.createFamily(family, label));
  }

  saveFamilyContext(request: ContractFamilyContextWrite): Observable<void> {
    return this.mutate({ kind: 'context' }, () => this.api.saveFamilyContext(request));
  }

  confirmDeletion(message: string): Observable<boolean> {
    const actions = this.i18n.actions();
    return this.confirm.modalDecision({
      header: actions.delete, message, acceptLabel: actions.delete, rejectLabel: actions.cancel, acceptSeverity: 'danger',
    }).pipe(filter(Boolean));
  }

  renameFamily(current: ContractFamily, label: string): Observable<void> {
    return this.mutate({ kind: 'renameFamily' }, () => this.api.renameFamily(current, label));
  }

  deleteFamily(family: ContractFamily): Observable<void> {
    return family.can_delete ? this.mutate({ kind: 'deleteFamily' }, () => this.api.deleteFamily(family)) : EMPTY;
  }

  hasFamilyInstance(family: ContractFamily): boolean {
    return this.familiesByKey().get(family.family)?.family_id === family.family_id;
  }

  clearRenameIssue(): void {
    this.familyRenameFailure.set(null);
  }

  openReassignment(template: ContractTemplate): void {
    if (this.canAct() && template.status === 'staged') this.readReassignment(template, null);
  }

  closeReassignment(): void {
    if (!this.saving()) this.reassignmentState.set(null);
  }

  refreshReassignment(): void {
    const change = this.reassignment();
    if (!change || change.state === 'loading' || this.busy()) return;
    if (change.state === 'error') this.readReassignment(change.template, change.review);
    this.refresh();
  }

  confirmReassignmentContext(): void {
    const change = this.assignmentContext();
    if (change?.review) this.reassignmentState.set({ ...change, review: null });
  }

  canAssign(target: ContractFamily): boolean {
    const change = this.assignmentContext();
    return !!change && !change.review && target.family !== change.snapshot.family && this.hasFamilyInstance(target);
  }

  reassignTemplate(target: ContractFamily | null): void {
    const change = this.assignmentContext();
    if (!change || !target || !this.canAssign(target)) return;
    this.mutate({ kind: 'reassignTemplate', template: change.template }, () =>
      this.api.reassignTemplate(change.snapshot, target).pipe(
        switchMap((revision) => this.api.getFormSections(revision, { mode: 'catalog', document_id: null }).pipe(
          map((state) => state.state === 'stale' ? this.i18n.sections().stale : null),
          catchError((error: unknown) => of(this.i18n.sectionError(contractSectionError(error)))),
          tap((message) => {
            if (message) this.toast.warn({ summary: change.template.original_filename, detail: message });
          }),
        )),
      )).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.closePreview();
      this.reassignmentState.set(null);
    });
  }

  deleteTemplate(template: ContractTemplate): Observable<void> {
    if (!this.findTemplate(template.template_id)?.can_delete) return EMPTY;
    return this.runDeletion({
      templateId: template.template_id,
      filename: template.original_filename,
      confirmActive: template.status === 'active',
    });
  }

  retryDeletion(deletion: PendingTemplateDeletion): void {
    this.runDeletion(deletion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  openFile(templateId: string, preview: boolean): void {
    const status = this.findTemplate(templateId)?.status;
    if (!this.canAct() || (status !== 'staged' && status !== 'active')) return;
    this.operation.set('file');
    const download = this.api.getDownloadUrl(templateId);
    const request: Observable<unknown> = preview
      ? this.files.openSigned(download, 'preview').pipe(tap((file) => this.currentPreview.set(file)))
      : this.files.downloadPrivatePdf(download, CONTRACT_TEMPLATE_PDF_PATH_PREFIX);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.operation.set(null)),
    ).subscribe({
      error: (error: unknown) => this.toast.danger({ summary: this.errorMessage(error, this.i18n.copy().fileFailed) }),
    });
  }

  closePreview(): void {
    this.currentPreview.set(null);
  }

  private readCatalog(): void {
    this.status.set('loading');
    this.api.readCatalog().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ templates, families }) => {
        this.familyRows.set(families);
        this.rows.set(templates);
        this.status.set('ready');
      },
      error: () => this.status.set('error'),
    });
  }

  private readReassignment(template: ContractTemplate, review: ReassignmentReview | null): void {
    const reading = { template, review, state: 'loading' } as const;
    this.reassignmentState.set(reading);
    const fail = (message: string) => this.reassignmentState.set({ ...reading, state: 'error', message });
    this.api.readCurrentRevision(template).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (snapshot) => {
        if (this.reassignment() !== reading) return;
        const changed = snapshot.family !== template.family || snapshot.status !== template.status;
        this.reassignmentState.set({ template, snapshot, state: 'ready', review: review ?? (changed ? 'changed' : null) });
        if (!review && changed) this.refresh();
      },
      error: (error: unknown) => {
        if (this.reassignment() !== reading) return;
        fail(error instanceof EdgeFunctionError && error.status === 404 ? this.i18n.errors().notFound :
          this.errorMessage(error, this.i18n.reassignment().readFailed));
      },
    });
  }

  private runDeletion(deletion: TemplateDeletion): Observable<void> {
    return this.mutate({ kind: 'delete', deletion }, () =>
      this.api.deleteTemplate(deletion.templateId, deletion.confirmActive));
  }

  private mutate(mutation: ContractCatalogMutation, request: () => Observable<unknown>): Observable<void> {
    return defer(() => {
      const { kind } = mutation;
      if (kind === 'delete' ? this.busy() : !this.canAct()) return EMPTY;
      this.operation.set('write');
      if (kind !== 'delete' && kind !== 'context') this.uncertainMutation.set(null);
      const refresh = () => this.readCatalog();
      return defer(request).pipe(
        map(() => {
          const { uploaded, deleted } = this.i18n.copy();
          if (kind === 'delete') {
            this.incompleteDeletions.update((deletions) =>
              deletions.filter(({ templateId }) => templateId !== mutation.deletion.templateId));
          }
          const summary = kind === 'delete' ? deleted : kind === 'upload' ? uploaded
            : kind === 'family' ? this.i18n.editor().familyCreated : this.i18n.status().changesSaved;
          this.toast.success({ summary });
        }),
        catchError((error: unknown) => {
          this.handleMutationFailure(mutation, error);
          return EMPTY;
        }),
        tap({ complete: refresh, error: refresh }),
        finalize(() => this.operation.set(null)),
      );
    });
  }

  private handleMutationFailure(mutation: ContractCatalogMutation, error: unknown): void {
    const { kind } = mutation;
    if (kind === 'context') throw error;
    const uncertain = !(error instanceof EdgeFunctionError) ||
      (error.code !== 'UPLOAD_FAILED' && isEdgeMutationResultUncertain(error));
    const status = error instanceof EdgeFunctionError ? error.status : null;
    const review = uncertain ? 'unknown' : status === 409 ? 'conflict' : null;
    if (kind === 'delete') {
      const cleanupFailed = error instanceof EdgeFunctionError && error.code === 'POST_COMMIT_STORAGE_CLEANUP_FAILED';
      if (cleanupFailed || uncertain) {
        const { deletion } = mutation;
        this.incompleteDeletions.update((deletions) => {
          const previous = deletions.find(({ templateId }) => templateId === deletion.templateId);
          const outcome = cleanupFailed || previous?.outcome === 'cleanupFailed' ? 'cleanupFailed' : 'unknown';
          return [...deletions.filter(({ templateId }) => templateId !== deletion.templateId), { ...deletion, outcome }];
        });
        return;
      }
    } else if (kind === 'renameFamily' || kind === 'reassignTemplate') {
      if (review) {
        if (kind === 'reassignTemplate') this.readReassignment(mutation.template, review);
        else this.familyRenameFailure.set(review);
        return;
      }
      if (kind === 'reassignTemplate' && status === 404) this.readReassignment(mutation.template, null);
    } else if (uncertain) {
      this.uncertainMutation.set(kind);
      return;
    }

    const { uploadFailed, deleteFailed } = this.i18n.copy();
    const { familyFailed, renameFamilyFailed } = this.i18n.editor();
    const fallback = {
      upload: uploadFailed, family: familyFailed, renameFamily: renameFamilyFailed,
      reassignTemplate: this.i18n.reassignment().failed, delete: deleteFailed, deleteFamily: this.i18n.familyDeletion().failed,
    }[kind];
    this.toast.danger({ summary: this.errorMessage(error, fallback) });
  }

  private findTemplate(templateId: string): ContractTemplate | undefined {
    return this.rows().find((template) => template.template_id === templateId);
  }

  private errorMessage(error: unknown, fallback: string): string {
    const key = edgeAccessErrorKey(error);
    return key ? this.i18n.errors()[key] : fallback;
  }
}
