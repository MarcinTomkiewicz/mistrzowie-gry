import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, signal, untracked, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { provideTranslocoScope, TranslocoService } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { StepperModule } from 'primeng/stepper';
import { distinctUntilChanged, finalize, forkJoin, map, Subject, Subscription, takeUntil } from 'rxjs';

import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../../../core/configs/commercial-pages.config';
import {
  EMPTY_COMMERCIAL_PAGE_PUBLICATION_ISSUE_INDEX,
  resolveCommercialPagePublicationIssues,
} from '../../../../core/domain/commercial-pages/commercial-page-publication-issues';
import { CommercialPagePreviews } from '../../../../core/facades/commercial-pages/commercial-page-previews';
import { CommercialPageCatalog } from '../../../../core/facades/commercial-pages/commercial-page-catalog';
import {
  mapCommercialPageEditorFormToDocument,
  resetCommercialPageEditorForm,
  setCommercialPageEditorEnabled,
} from '../../../../core/factories/commercial-page-editor-form.factory';
import { readCommercialPageSaveIssues } from '../../../../core/reads/commercial-pages/commercial-page-detail.contract';
import { EdgeFunctionError } from '../../../../core/types/edge-function-error';
import { RpcError } from '../../../../core/types/rpc-error';
import { CommercialConstantAdmin } from '../../../../core/services/commercial-constant-admin/commercial-constant-admin';
import { CommercialPageAdmin } from '../../../../core/services/commercial-page-admin/commercial-page-admin';
import { UiToast } from '../../../../core/services/ui-toast/ui-toast';
import type { CommercialPageAdminDetail, CommercialPagePublicationIssue, CommercialPagePublicationReceipt } from '../../../../core/types/commercial-page-admin';
import type { CommercialPageEditorDocument } from '../../../../core/types/commercial-page-editor';
import { CommercialPagePreviewContent } from '../commercial-page-preview-content';
import { LoadingOverlay } from '../../../../common/loading-overlay/loading-overlay';
import { createAdminCommercialPagesI18n } from '../admin-commercial-pages.i18n';
import { CommercialPagePublication } from '../commercial-page-publication/commercial-page-publication';
import { CommercialPageMetadataEditor } from './commercial-page-metadata-editor';
import { CommercialPageSectionsEditor } from './commercial-page-sections-editor';
import { CommercialPageSeoEditor } from './commercial-page-seo-editor';
import { CommercialProductsEditor } from './commercial-products-editor';
import { CommercialPublicationIssueMessages } from './commercial-publication-issue-messages';

@Component({
  selector: 'app-commercial-page-editor',
  imports: [
    NgTemplateOutlet, ReactiveFormsModule, ButtonModule, DialogModule, StepperModule, LoadingOverlay,
    CommercialPagePreviewContent, CommercialPagePublication, CommercialPageMetadataEditor, CommercialPageSectionsEditor,
    CommercialPageSeoEditor, CommercialProductsEditor, CommercialPublicationIssueMessages,
  ],
  templateUrl: './commercial-page-editor.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [
    CommercialPageCatalog,
    CommercialPagePreviews,
    provideTranslocoScope('adminCommercialPages', 'adminCommercialCatalog', 'commercialPages', 'common'),
  ],
})
export class CommercialPageEditor {
  private readonly destroyRef = inject(DestroyRef);
  private readonly constants = inject(CommercialConstantAdmin);
  private readonly pages = inject(CommercialPageAdmin);
  private readonly router = inject(Router);
  private readonly toast = inject(UiToast);
  private readonly transloco = inject(TranslocoService);
  private validation?: Subscription;

  private readonly route = inject(ActivatedRoute);
  private readonly pageChanged = new Subject<void>();
  protected readonly i18n = createAdminCommercialPagesI18n();
  protected readonly catalog = inject(CommercialPageCatalog);
  protected readonly form = this.catalog.form;
  protected readonly detail = signal<CommercialPageAdminDetail | null>(null);
  protected readonly publicationOpen = signal(false);
  protected readonly preview = inject(CommercialPagePreviews);
  protected readonly publicationDiagnostics = signal(EMPTY_COMMERCIAL_PAGE_PUBLICATION_ISSUE_INDEX);
  protected readonly saveIssues = signal<readonly CommercialPagePublicationIssue[]>([]);
  protected readonly constantTokens = signal<string[]>([]);
  protected readonly reloadRequired = signal<'conflict' | 'published' | number | null>(null);
  protected readonly savedAwaitingReload = computed(() => this.reloadRequired() !== null && this.reloadRequired() !== 'conflict');
  protected readonly activeStep = signal(1);
  protected readonly activeSectionId = signal<string | null>(null);
  protected readonly activeBlockId = signal<string | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly isSaving = signal(false);
  protected readonly isPreviewing = this.preview.loading;
  protected readonly isQuickPreviewOpen = signal(false);
  protected readonly blocked = computed(() => this.isLoading() || this.isSaving() || this.isPreviewing() ||
    this.reloadRequired() !== null || this.catalog.refreshing() || this.catalog.pending() || this.catalog.failed());

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.invalidatePreview();
      this.saveIssues.set([]);
    });
    effect(() => {
      if (this.catalog.refreshing() || this.catalog.failed()) {
        untracked(() => this.invalidatePreview());
      }
    });
    this.route.paramMap.pipe(
      map(params => params.get('id')), distinctUntilChanged(), takeUntilDestroyed(),
    ).subscribe(() => {
      this.pageChanged.next();
      this.isQuickPreviewOpen.set(false);
      this.preview.clear();
      this.detail.set(null);
      this.reloadRequired.set(null);
      this.activeStep.set(1);
      this.activeSectionId.set(null);
      this.activeBlockId.set(null);
      this.loadPage();
    });
  }

  private invalidatePreview(): void {
    this.validation?.unsubscribe();
    this.publicationOpen.set(false);
    if (this.preview.source() !== 'published' || this.form.dirty) this.preview.clear();
  }

  protected loadPage(): void {
    this.invalidatePreview();
    const pageId = this.route.snapshot.paramMap.get('id');
    this.isLoading.set(!!pageId);
    if (!pageId) return;
    const revision = this.reloadRequired();
    const locale = COMMERCIAL_PAGE_DEFAULT_LOCALE;
    forkJoin({
      detail: this.pages.getDetail(pageId, locale, typeof revision === 'number' ? revision : undefined),
      constants: this.constants.getList(),
      catalog: this.catalog.load(),
      labels: this.transloco.load(`adminCommercialCatalog/${locale}`),
      commercialPages: this.transloco.load(`commercialPages/${locale}`),
      common: this.transloco.load(`common/${locale}`),
    }).pipe(
      takeUntil(this.pageChanged), takeUntilDestroyed(this.destroyRef),
      finalize(() => this.isLoading.set(false)),
    ).subscribe({
      next: ({ detail, constants, catalog }) => {
        this.constantTokens.set(constants.map(constant => constant.syntax));
        this.preview.clear();
        this.applyDetail(detail);
        this.catalog.initialize(catalog);
        this.loadPublicationDiagnostics(detail);
      },
      error: (error: unknown) => this.toast.danger({
        summary: this.i18n.editorPage().loadErrorTitle,
        detail: error instanceof EdgeFunctionError ? this.i18n.references().contract : this.i18n.editorToast().loadFailedDetail,
      }),
    });
  }

  private applyDetail(detail: CommercialPageAdminDetail): void {
    this.detail.set(detail);
    this.reloadRequired.set(null);
    this.saveIssues.set([]);
    this.publicationDiagnostics.set(EMPTY_COMMERCIAL_PAGE_PUBLICATION_ISSUE_INDEX);
    resetCommercialPageEditorForm(this.form, detail.draft);
    setCommercialPageEditorEnabled(this.form, true, detail.page.kind === 'offer');
  }

  protected saveDraft(): void {
    const detail = this.detail();
    if (!detail || this.blocked() || this.form.pristine) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      const copy = this.i18n.commonForm();
      this.toast.danger({ summary: copy.invalidSummary, detail: this.form.errors ? this.i18n.references().invalid : copy.invalid });
      return;
    }

    const toast = this.i18n.editorToast();
    let document: CommercialPageEditorDocument;
    try {
      document = mapCommercialPageEditorFormToDocument(this.form, detail.draft);
    } catch {
      this.toast.danger({ summary: toast.saveFailedSummary, detail: this.i18n.commonForm().invalid });
      return;
    }
    this.invalidatePreview();
    this.isSaving.set(true);
    this.saveIssues.set([]);
    setCommercialPageEditorEnabled(this.form, false, detail.page.kind === 'offer');
    this.pages.saveDraft(detail.page.id, detail.draftRevision, document, detail.page.locale).pipe(
      takeUntil(this.pageChanged), takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.isSaving.set(false);
        if (!this.savedAwaitingReload()) {
          setCommercialPageEditorEnabled(this.form, true, detail.page.kind === 'offer');
        }
      }),
    ).subscribe({
      next: result => {
        this.reloadRequired.set(result.draftRevision);
        if (result.changed) this.toast.success({ summary: toast.saveSuccessSummary, detail: toast.saveSuccessDetail });
        else this.toast.info({ summary: this.i18n.references().unchanged });
        this.loadPage();
      },
      error: (error: unknown) => this.handleSaveError(error, document),
    });
  }

  private handleSaveError(error: unknown, document: CommercialPageEditorDocument): void {
    if (error instanceof RpcError && error.code === '40001') {
      this.reloadRequired.set('conflict');
      return;
    }
    const toast = this.i18n.editorToast();
    let message = error instanceof EdgeFunctionError ? this.i18n.references().contract : toast.saveFailedDetail;
    if (error instanceof RpcError && error.code === '42501') message = this.i18n.commonErrors().accessDenied;
    try {
      const issues = readCommercialPageSaveIssues(error);
      if (issues.length) {
        this.saveIssues.set(issues);
        this.publicationDiagnostics.set(resolveCommercialPagePublicationIssues(issues, document));
        message = this.i18n.commonForm().invalid;
      }
    } catch {
      message = this.i18n.references().contract;
    }
    this.toast.danger({ summary: toast.saveFailedSummary, detail: message });
  }

  protected openPublication(): void {
    const detail = this.detail();
    if (!detail || this.blocked() || this.form.dirty) return;

    this.validation?.unsubscribe();
    this.publicationOpen.set(true);
  }

  protected onPublished({ document, detail }: CommercialPagePublicationReceipt): void {
    this.publicationOpen.set(false);
    this.preview.acceptPublished(document);
    if (!detail) {
      this.reloadRequired.set('published');
      return;
    }
    this.applyDetail(detail);
    this.catalog.refresh();
  }

  protected goBack(): void {
    if (this.isSaving()) return;

    void this.router.navigate(['/admin/content/offers']);
  }

  protected openQuickPreview(): void {
    if (this.blocked() || this.publicationOpen()) return;
    this.isQuickPreviewOpen.set(true);
    this.loadWorkingPreview();
  }

  protected handleStepActivation(step: number | undefined): void {
    if (step === 4) this.loadWorkingPreview();
  }

  protected loadWorkingPreview(): void {
    const detail = this.detail();
    if (!detail || this.blocked() || this.publicationOpen()) return;
    this.validation?.unsubscribe();
    try {
      const edited = this.form.dirty ? mapCommercialPageEditorFormToDocument(this.form, detail.draft) : undefined;
      this.preview.working(detail, edited, issues => {
        this.publicationDiagnostics.set(resolveCommercialPagePublicationIssues(issues, edited ?? detail.draft));
        if (this.preview.failure()?.code === '40001') this.reloadRequired.set('conflict');
        if (!edited && !issues.length && !this.preview.failure()) this.loadPublicationDiagnostics(detail);
      });
    } catch (error) {
      this.preview.clear();
      this.preview.fail(error);
    }
  }

  private loadPublicationDiagnostics(detail: CommercialPageAdminDetail): void {
    this.validation?.unsubscribe();
    this.validation = this.pages.validateDraft(detail.page.id, detail.page.locale).pipe(
      takeUntil(this.pageChanged), takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (issues) => {
        this.publicationDiagnostics.set(resolveCommercialPagePublicationIssues(issues, detail.draft));
      },
      error: (error: unknown) => {
        const toast = this.i18n.publicationToast();
        this.publicationDiagnostics.set(EMPTY_COMMERCIAL_PAGE_PUBLICATION_ISSUE_INDEX);
        this.preview.fail(error);
        const failure = this.preview.failure();
        this.toast.danger({ summary: toast.validationFailedSummary, detail: failure?.detail ?? toast.validationFailedDetail });
      },
    });
  }
}
