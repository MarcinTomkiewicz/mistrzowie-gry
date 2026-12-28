import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';
import { provideTranslocoScope } from '@jsverse/transloco';

import { createCommonCtaI18n } from '../../core/translations/common.i18n';
import { createCommercialPageI18n } from '../../core/translations/commercial-pages.i18n';
import type { BreadcrumbItem } from '../../core/types/breadcrumb';
import type { CommercialPageDocument } from '../../core/types/commercial-page';
import { formatDateLabel } from '../../core/utils/date';
import { Breadcrumbs } from '../breadcrumbs/breadcrumbs';
import { CommercialPageSection } from './commercial-page-section';

@Component({
  selector: 'app-commercial-page-renderer',
  imports: [Breadcrumbs, CommercialPageSection],
  templateUrl: './commercial-page-renderer.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [
    provideTranslocoScope('commercialPages', 'common'),
  ],
})
export class CommercialPageRenderer {
  readonly document = input.required<CommercialPageDocument>();

  protected readonly i18n = createCommercialPageI18n();
  private readonly commonCta = createCommonCtaI18n();

  protected readonly breadcrumbs = computed<BreadcrumbItem[]>(() => {
    const { heading } = this.document().page;
    const home = { label: this.commonCta().goHome, path: '/' };
    return heading ? [home, { label: heading }] : [home];
  });

  protected readonly effectiveFrom = computed(() => {
    const effectiveFrom = this.document().page.effectiveFrom;

    return effectiveFrom
      ? formatDateLabel(effectiveFrom, this.document().page.locale)
      : null;
  });
}
