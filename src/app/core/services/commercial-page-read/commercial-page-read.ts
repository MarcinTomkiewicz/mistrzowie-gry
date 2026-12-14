import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable } from 'rxjs';

import {
  COMMERCIAL_PAGE_DEFAULT_LOCALE,
  COMMERCIAL_PAGE_RPC,
} from '../../configs/commercial-pages.config';
import { readPublicPageList } from '../../reads/commercial-pages/commercial-navigation.contract';
import type { PublicCommercialPageDocument, PublicCommercialPageNavItem } from '../../types/commercial-page';
import { Backend } from '../backend/backend';

@Injectable({ providedIn: 'root' })
export class CommercialPageRead {
  private readonly backend = inject(Backend);

  getList(
    locale = COMMERCIAL_PAGE_DEFAULT_LOCALE,
  ): Observable<PublicCommercialPageNavItem[]> {
    return this.backend.rpc<unknown>(
      COMMERCIAL_PAGE_RPC.getPublicList,
      { p_locale: locale },
    ).pipe(map(readPublicPageList));
  }

  getBySlug(
    slug: string,
    locale = COMMERCIAL_PAGE_DEFAULT_LOCALE,
  ): Observable<PublicCommercialPageDocument | null> {
    // PostgreSQL btrim(text) removes only spaces by default.
    const requestedSlug = slug.replace(/^ +| +$/g, '').toLowerCase();
    return forkJoin({
      reader: import('../../reads/commercial-pages/commercial-page-document.contract'),
      value: this.backend.rpc<unknown>(COMMERCIAL_PAGE_RPC.getPublicBySlug, { p_slug: requestedSlug, p_locale: locale }),
    }).pipe(map(({ reader, value }) => reader.readPublicPage(value, requestedSlug, locale)));
  }
}
