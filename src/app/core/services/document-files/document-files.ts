import { inject, Injectable } from '@angular/core';
import { finalize, from, map, switchMap, tap, type Observable } from 'rxjs';

import type { IPdfPreview } from '../../interfaces/i-pdf';
import { fetchPrivatePdf } from '../../utils/private-pdf';
import { Platform } from '../platform/platform';

@Injectable({ providedIn: 'root' })
export class DocumentFiles {
  private readonly platform = inject(Platform);

  openSigned(
    request: Observable<{ url: string; filename: string }>, action: 'preview' | 'download',
  ): Observable<IPdfPreview | null> {
    return request.pipe(map(({ url, filename }) => {
      if (action === 'preview') return { url, title: filename };
      this.platform.openNewTab(url);
      return null;
    }));
  }

  readPrivatePdf(request: Observable<{ url: string; filename: string }>, pathPrefix: string) {
    return request.pipe(switchMap(({ url, filename }) => {
      const controller = new AbortController();
      return from(fetchPrivatePdf(url, pathPrefix, controller.signal)).pipe(
        map((blob) => ({ blob, filename })), finalize(() => controller.abort()),
      );
    }));
  }

  downloadPrivatePdf(request: Observable<{ url: string; filename: string }>, pathPrefix: string) {
    return this.readPrivatePdf(request, pathPrefix).pipe(tap(({ blob, filename }) => this.platform.downloadBlob(blob, filename)));
  }
}
