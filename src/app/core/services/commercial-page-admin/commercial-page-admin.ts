import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import {
  COMMERCIAL_PAGE_DEFAULT_LOCALE,
  COMMERCIAL_PAGE_RPC,
} from '../../configs/commercial-pages.config';
import { readCommercialPageDetail, readCommercialPageSave } from '../../reads/commercial-pages/commercial-page-detail.contract';
import { readCommercialPageList } from '../../reads/commercial-pages/commercial-page-list.contract';
import { readPageIssues } from '../../reads/commercial-catalog/catalog-publication-issues';
import {
  readPagePublication, readSavedPreview, readUnsavedPreview,
} from '../../reads/commercial-pages/commercial-page-preview.contract';
import type { CatalogVersion } from '../../types/commercial-catalog';
import type {
  CommercialPageAdminDetail,
  CommercialPageAdminListItem,
  CommercialPageAdminSavePayload,
  CommercialPageApproval,
  CommercialPageRevisionRequest,
  CommercialPageSavedPreview,
  CommercialPageUnsavedPreview,
  CommercialPageSaveResult,
  CommercialPagePublicationIssue,
  CommercialPagePublishResult,
} from '../../types/commercial-page-admin';
import type { CommercialPageEditorDocument } from '../../types/commercial-page-editor';
import { Backend } from '../backend/backend';

@Injectable({ providedIn: 'root' })
export class CommercialPageAdmin {
  private readonly backend = inject(Backend);

  getList(): Observable<CommercialPageAdminListItem[]> {
    return this.backend.rpc<unknown>(COMMERCIAL_PAGE_RPC.getAdminList).pipe(
      map((value) => readCommercialPageList(value, 'pages')),
    );
  }

  getDetail(
    pageId: string,
    locale = COMMERCIAL_PAGE_DEFAULT_LOCALE,
    savedRevision?: number,
  ): Observable<CommercialPageAdminDetail> {
    return this.backend.rpc<unknown>(
      COMMERCIAL_PAGE_RPC.getAdminDetail,
      { p_page_id: pageId, p_locale: locale },
    ).pipe(map(value => readCommercialPageDetail(value, pageId, locale, savedRevision)));
  }

  saveDraft(
    pageId: string,
    expectedRevision: number,
    document: CommercialPageEditorDocument,
    locale = COMMERCIAL_PAGE_DEFAULT_LOCALE,
  ): Observable<CommercialPageSaveResult> {
    const payload = {
      p_page_id: pageId,
      p_locale: locale,
      p_expected_revision: expectedRevision,
      p_document: document,
    } satisfies CommercialPageAdminSavePayload;

    return this.backend.rpc<unknown>(COMMERCIAL_PAGE_RPC.saveAdminDraft, payload).pipe(
      map(value => readCommercialPageSave(value, expectedRevision)),
    );
  }

  validateDraft(
    pageId: string,
    locale = COMMERCIAL_PAGE_DEFAULT_LOCALE,
  ): Observable<CommercialPagePublicationIssue[]> {
    return this.backend.rpc<unknown>(
      COMMERCIAL_PAGE_RPC.validateAdminDraft,
      { p_page_id: pageId, p_locale: locale },
    ).pipe(map(value => readPageIssues(value, 'issues')));
  }

  getPreview(request: CommercialPageRevisionRequest, state: CatalogVersion): Observable<CommercialPageSavedPreview> {
    return this.backend.rpc<unknown>(COMMERCIAL_PAGE_RPC.getAdminPreview, {
      p_page_id: request.pageId,
      p_locale: request.locale,
      p_expected_revision: request.draftRevision,
      p_dependency_state: state,
    }).pipe(map(value => readSavedPreview(value, request, state)));
  }

  getUnsavedPreview(
    request: Pick<CommercialPageRevisionRequest, 'pageId' | 'locale'>,
    document: CommercialPageEditorDocument,
    state: CatalogVersion,
  ): Observable<CommercialPageUnsavedPreview> {
    return this.backend.rpc<unknown>(COMMERCIAL_PAGE_RPC.getAdminUnsavedPreview, {
      p_page_id: request.pageId,
      p_locale: request.locale,
      p_document: document,
      p_dependency_state: state,
    }).pipe(map(value => readUnsavedPreview(value, request, state)));
  }

  publish(approval: CommercialPageApproval): Observable<CommercialPagePublishResult> {
    return this.backend.rpc<unknown>(COMMERCIAL_PAGE_RPC.publishAdmin, {
      p_page_id: approval.pageId,
      p_locale: approval.locale,
      p_expected_revision: approval.draftRevision,
      p_effective_from: approval.effectiveFrom,
      p_expected_fingerprint: approval.fingerprint,
    }).pipe(map(value => readPagePublication(value, approval)));
  }
}
