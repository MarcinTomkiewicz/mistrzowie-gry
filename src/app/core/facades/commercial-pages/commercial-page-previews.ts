import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { EMPTY, finalize, map, Observable, Subscription, switchMap, tap } from 'rxjs';

import { toPagePublicationError } from '../../reads/commercial-catalog/catalog-publication-issues';
import { CommercialPageAdmin } from '../../services/commercial-page-admin/commercial-page-admin';
import { Navigation } from '../../services/navigation/navigation';
import type { CatalogPublicationError } from '../../types/catalog-publication';
import type { CommercialPageDocument, PublicCommercialPageDocument } from '../../types/commercial-page';
import type {
  CommercialPageAdminDetail, CommercialPageApproval, CommercialPagePublicationIssue, CommercialPageRevisionRequest,
  CommercialPagePublicationReceipt, CommercialPageSavedPreview, CommercialPageUnsavedPreview,
} from '../../types/commercial-page-admin';
import type { CommercialPageEditorDocument } from '../../types/commercial-page-editor';

@Injectable()
export class CommercialPagePreviews {
  private readonly pages = inject(CommercialPageAdmin);
  private readonly navigation = inject(Navigation);
  private request?: Subscription;

  readonly receipt = signal<PublicCommercialPageDocument | null>(null);
  readonly loading = signal(false);
  readonly source = signal<'unsaved' | 'saved' | 'publication' | 'published' | null>(null);
  readonly revision = signal<number | null>(null);
  readonly document = signal<CommercialPageDocument | null>(null);
  readonly issues = signal<CommercialPagePublicationIssue[]>([]);
  readonly failure = signal<(CatalogPublicationError & { code?: string }) | null>(null);
  readonly plan = signal<Omit<CommercialPageApproval, 'effectiveFrom'> | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
  }

  clear(): void {
    this.request?.unsubscribe();
    this.plan.set(null);
    this.receipt.set(null);
    this.source.set(null);
    this.revision.set(null);
    this.document.set(null);
    this.issues.set([]);
    this.failure.set(null);
  }

  working(
    detail: CommercialPageAdminDetail,
    edited?: CommercialPageEditorDocument,
    diagnostics?: (issues: CommercialPagePublicationIssue[]) => void,
  ): void {
    if (this.loading()) return;
    this.clear();
    const { page: { id: pageId, locale }, draftRevision } = detail;
    const request = { pageId, locale, draftRevision };
    this.source.set(edited ? 'unsaved' : 'saved');
    this.revision.set(draftRevision);
    const preview: Observable<CommercialPageSavedPreview | CommercialPageUnsavedPreview> = edited
      ? this.pages.getUnsavedPreview(request, edited, 'draft')
      : this.pages.getPreview(request, 'draft');
    this.run(preview, result => {
      this.document.set(result.document);
      const issues = 'issues' in result ? result.issues : [];
      this.issues.set(issues);
      diagnostics?.(issues);
    }, diagnostics);
  }

  prepare(request: CommercialPageRevisionRequest, refresh: boolean): void {
    if (this.loading()) return;
    this.clear();
    this.source.set('publication');
    const { pageId, locale } = request;
    const saved = refresh
      ? this.pages.getDetail(pageId, locale).pipe(
          switchMap(({ draftRevision }) => this.pages.getPreview({ pageId, locale, draftRevision }, 'published')),
        )
      : this.pages.getPreview(request, 'published');

    this.run(saved.pipe(
      tap(({ document, draftRevision }) => {
        this.document.set(document);
        this.revision.set(draftRevision);
      }),
      switchMap(({ fingerprint, draftRevision }) => this.pages.validateDraft(pageId, locale).pipe(
        map(issues => ({ issues, fingerprint, draftRevision })),
      )),
    ), ({ issues, fingerprint, draftRevision }) => {
      this.issues.set(issues);
      if (!issues.length) this.plan.set({ pageId, locale, draftRevision, fingerprint });
    });
  }

  publish(
    approval: CommercialPageApproval,
    announce: () => void,
    done: (receipt: CommercialPagePublicationReceipt) => void,
  ): void {
    const plan = this.plan();
    if (this.loading() || !plan || approval.pageId !== plan.pageId || approval.locale !== plan.locale ||
      approval.draftRevision !== plan.draftRevision || approval.fingerprint !== plan.fingerprint) return;

    this.plan.set(null);
    this.run(this.pages.publish(approval).pipe(
      switchMap(result => {
        if (!result.published) {
          this.issues.set(result.issues);
          return EMPTY;
        }
        this.receipt.set(result.document);
        this.document.set(result.document);
        this.source.set('published');
        this.navigation.refreshCommercialPages();
        announce();
        return this.readBack(result.document, approval.draftRevision);
      }),
    ), done);
  }

  reloadDetail(done: (receipt: CommercialPagePublicationReceipt) => void): void {
    const document = this.receipt();
    const revision = this.revision();
    if (!document || !revision || this.loading()) return;
    this.failure.set(null);
    this.issues.set([]);
    this.run(this.readBack(document, revision), done);
  }

  private readBack(document: PublicCommercialPageDocument, revision: number) {
    return this.pages.getDetail(document.page.id, document.page.locale, revision).pipe(
      map(detail => ({ document, detail })),
    );
  }

  acceptPublished(document: PublicCommercialPageDocument): void {
    this.clear();
    this.document.set(document);
    this.source.set('published');
  }

  fail(error: unknown): void {
    this.plan.set(null);
    const failure = toPagePublicationError(error);
    this.failure.set(failure);
    const diagnostic = failure.diagnostic;
    this.issues.set(diagnostic && 'issues' in diagnostic ? diagnostic.issues : []);
  }

  private run<T>(source: Observable<T>, next: (result: T) => void, diagnostics?: (issues: CommercialPagePublicationIssue[]) => void) {
    this.loading.set(true);
    this.request = source.pipe(finalize(() => this.loading.set(false))).subscribe({
      next,
      error: (error: unknown) => {
        this.fail(error);
        diagnostics?.(this.issues());
      },
    });
  }
}
