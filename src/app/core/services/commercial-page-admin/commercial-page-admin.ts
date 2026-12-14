import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import {
  COMMERCIAL_PAGE_DEFAULT_LOCALE,
  COMMERCIAL_PAGE_RPC,
} from '../../configs/commercial-pages.config';
import { readCommercialPageDetail, readCommercialPageSave } from '../../reads/commercial-pages/commercial-page-detail.contract';
import { readCommercialPageList } from '../../reads/commercial-pages/commercial-page-list.contract';
import type {
  CommercialPageAdminDetail,
  CommercialPageAdminListItem,
  CommercialPageAdminSavePayload,
  CommercialPageAdminUnsavedPreviewPayload,
  CommercialPageSaveResult,
  CommercialPagePublicationIssue,
  CommercialPagePublishResult,
} from '../../types/commercial-page-admin';
import type { CommercialPageBuilderDocument } from '../../types/commercial-page-builder';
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
    return this.backend.rpc<CommercialPagePublicationIssue[]>(
      COMMERCIAL_PAGE_RPC.validateAdminDraft,
      { p_page_id: pageId, p_locale: locale },
    );
  }

  getPreview(
    pageId: string,
    locale = COMMERCIAL_PAGE_DEFAULT_LOCALE,
  ): Observable<CommercialPageBuilderDocument> {
    return this.backend.rpc<CommercialPageBuilderDocument>(
      COMMERCIAL_PAGE_RPC.getAdminPreview,
      { p_page_id: pageId, p_locale: locale },
    );
  }

  getUnsavedPreview(
    pageId: string,
    document: CommercialPageEditorDocument,
    locale = COMMERCIAL_PAGE_DEFAULT_LOCALE,
  ): Observable<CommercialPageBuilderDocument> {
    const payload = {
      p_page_id: pageId,
      p_locale: locale,
      p_document: document,
    } satisfies CommercialPageAdminUnsavedPreviewPayload;

    return this.backend.rpc<CommercialPageBuilderDocument>(
      COMMERCIAL_PAGE_RPC.getAdminUnsavedPreview,
      payload,
    );
  }

  publish(
    pageId: string,
    effectiveFrom: string,
    locale = COMMERCIAL_PAGE_DEFAULT_LOCALE,
  ): Observable<CommercialPagePublishResult> {
    return this.backend.rpc<CommercialPagePublishResult>(
      COMMERCIAL_PAGE_RPC.publishAdmin,
      {
        p_page_id: pageId,
        p_locale: locale,
        p_effective_from: effectiveFrom,
      },
    );
  }
}
