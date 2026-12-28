import { Component, computed, DestroyRef, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';

import { provideTranslocoScope, TranslocoService } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { finalize, forkJoin } from 'rxjs';

import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../../../core/configs/commercial-pages.config';
import { CommercialPageAdmin } from '../../../../core/services/commercial-page-admin/commercial-page-admin';
import { UiToast } from '../../../../core/services/ui-toast/ui-toast';
import type { CommercialPageAdminListItem } from '../../../../core/types/commercial-page-admin';
import {
  formatDateLabel,
  formatTimestampLabel,
} from '../../../../core/utils/date';
import { LoadingOverlay } from '../../../../common/loading-overlay/loading-overlay';
import { createAdminCommercialPagesI18n } from '../admin-commercial-pages.i18n';
import { CommercialPagePublication } from '../commercial-page-publication/commercial-page-publication';

@Component({
  selector: 'app-commercial-page-list',
  imports: [
    ButtonModule,
    RouterLink,
    TableModule,
    LoadingOverlay,
    CommercialPagePublication,
  ],
  templateUrl: './commercial-page-list.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope('adminCommercialPages', 'commercialPages', 'common')],
})
export class CommercialPageList {
  private readonly destroyRef = inject(DestroyRef);
  private readonly transloco = inject(TranslocoService);
  private readonly pages = inject(CommercialPageAdmin);
  private readonly router = inject(Router);
  private readonly toast = inject(UiToast);

  protected readonly i18n = createAdminCommercialPagesI18n();
  protected readonly rows = signal<CommercialPageAdminListItem[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly hasLoadError = signal(false);
  protected readonly publicationPage =
    signal<CommercialPageAdminListItem | null>(null);

  protected readonly rowVms = computed(() => {
    const draftStatus = this.i18n.draftStatus();
    const values = this.i18n.commonValues();

    return this.rows().map((page) => ({
      page,
      draftStatusLabel: page.hasDraftChanges
        ? draftStatus.dirty
        : draftStatus.clean,
      draftStatusClass: page.hasDraftChanges
        ? 'tag-badge tag-badge--warn'
        : 'tag-badge tag-badge--success',
      draftUpdatedAtLabel:
        formatTimestampLabel(page.draftUpdatedAt, page.locale) ??
        values.notAvailable,
      publishedAtLabel:
        formatTimestampLabel(page.publishedAt, page.locale) ??
        values.notAvailable,
      publishedByLabel: page.publishedBy ?? values.notAvailable,
      effectiveFromLabel: page.effectiveFrom
        ? formatDateLabel(page.effectiveFrom, page.locale)
        : values.notAvailable,
    }));
  });

  constructor() {
    this.loadPages();
  }

  protected loadPages(): void {
    if (this.isLoading()) return;
    this.isLoading.set(true);
    this.hasLoadError.set(false);

    forkJoin({
      pages: this.pages.getList(),
      labels: this.transloco.load(`commercialPages/${COMMERCIAL_PAGE_DEFAULT_LOCALE}`),
    }).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: ({ pages }) => this.rows.set(pages),
        error: () => {
          const toast = this.i18n.listToast();

          this.rows.set([]);
          this.hasLoadError.set(true);
          this.toast.danger({
            summary: this.i18n.listPage().loadErrorTitle,
            detail: toast.loadFailedDetail,
          });
        },
      });
  }

  protected editPage(page: CommercialPageAdminListItem): void {
    void this.router.navigate(['/admin/content/offers', page.id, 'edit']);
  }

  protected previewPage(page: CommercialPageAdminListItem): void {
    void this.router.navigate(['/admin/content/offers', page.id, 'preview']);
  }

  protected openPublication(page: CommercialPageAdminListItem): void {
    if (!this.isLoading() && !this.publicationPage()) this.publicationPage.set(page);
  }

  protected onPublished(): void {
    this.publicationPage.set(null);
    this.loadPages();
  }
}
