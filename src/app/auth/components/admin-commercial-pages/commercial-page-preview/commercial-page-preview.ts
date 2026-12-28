import { Component, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { provideTranslocoScope, TranslocoService } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { catchError, distinctUntilChanged, forkJoin, map, of, startWith, Subject, switchMap } from 'rxjs';

import { LoadingOverlay } from '../../../../common/loading-overlay/loading-overlay';
import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../../../core/configs/commercial-pages.config';
import { CommercialPagePreviews } from '../../../../core/facades/commercial-pages/commercial-page-previews';
import { CommercialPageAdmin } from '../../../../core/services/commercial-page-admin/commercial-page-admin';
import { Seo } from '../../../../core/services/seo/seo';
import type { CommercialPageAdminDetail, CommercialPagePublicationReceipt } from '../../../../core/types/commercial-page-admin';
import { createAdminCommercialPagesI18n } from '../admin-commercial-pages.i18n';
import { CommercialPagePreviewContent } from '../commercial-page-preview-content';
import { CommercialPagePublication } from '../commercial-page-publication/commercial-page-publication';

@Component({
  selector: 'app-commercial-page-preview',
  imports: [ButtonModule, LoadingOverlay, CommercialPagePreviewContent, CommercialPagePublication],
  templateUrl: './commercial-page-preview.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [CommercialPagePreviews, provideTranslocoScope('adminCommercialPages', 'commercialPages', 'common')],
})
export class CommercialPagePreview {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly seo = inject(Seo);
  protected readonly refresh = new Subject<void>();
  protected readonly preview = inject(CommercialPagePreviews);
  protected readonly i18n = createAdminCommercialPagesI18n();
  protected readonly detail = signal<CommercialPageAdminDetail | null>(null);
  protected readonly publicationOpen = signal(false);
  protected readonly isLoading = signal(true);

  constructor() {
    const pages = inject(CommercialPageAdmin);
    const transloco = inject(TranslocoService);
    effect(() => this.seo.apply({ title: this.i18n.previewPage().seoTitle, robots: 'noindex,nofollow' }));

    this.route.paramMap.pipe(
      map(params => params.get('id')),
      distinctUntilChanged(),
      switchMap(id => this.refresh.pipe(
        startWith(undefined),
        switchMap(() => {
          this.publicationOpen.set(false);
          this.detail.set(null);
          this.preview.clear();
          this.isLoading.set(true);
          if (!id) return of(null);
          return forkJoin({
            detail: pages.getDetail(id),
            labels: transloco.load(`commercialPages/${COMMERCIAL_PAGE_DEFAULT_LOCALE}`),
          }).pipe(
            map(({ detail }) => detail),
            catchError((error: unknown) => {
              this.preview.fail(error);
              return of(null);
            }),
          );
        }),
      )),
      takeUntilDestroyed(),
    ).subscribe(detail => {
      this.isLoading.set(false);
      this.detail.set(detail);
      if (detail) this.preview.working(detail);
    });
  }

  protected goToEditor(): void {
    void this.router.navigate(['/admin/content/offers', this.route.snapshot.paramMap.get('id'), 'edit']);
  }

  protected onPublished({ document, detail }: CommercialPagePublicationReceipt): void {
    this.publicationOpen.set(false);
    this.detail.set(detail);
    this.preview.acceptPublished(document);
  }
}
