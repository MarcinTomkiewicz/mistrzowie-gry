import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';

import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';

import { createCommonCtaI18n } from '../../../core/translations/common.i18n';
import type { CatalogImpactDocument, CatalogPublicationPlan } from '../../../core/types/catalog-publication';
import { formatDateLabel } from '../../../core/utils/date';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { CatalogImpactContent } from './catalog-impact-content';
import { CatalogImpactIssues } from './catalog-impact-issues';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-impact',
  imports: [ButtonModule, TableModule, ResponsiveTableCell, CatalogImpactContent, CatalogImpactIssues],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-impact.html',
})
export class CatalogImpact {
  readonly plan = input.required<CatalogPublicationPlan>();
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly cta = createCommonCtaI18n();
  protected readonly rows = computed(() => {
    const { selection, documents } = this.plan();
    const pages = new Map(selection.map((item) => [item.documentId, item]));
    return documents.map((item) => {
      const page = pages.get(item.documentId);
      return {
        item, documentId: item.documentId, title: item.after?.heading ?? item.before?.heading ?? item.sourceKey,
        effectiveFrom: page && formatDateLabel(page.effectiveFrom),
      };
    });
  });
  protected readonly affected = computed(() => this.plan().documents.filter(({ affected }) => affected).length);
  protected readonly trackRow = (_index: number, row: { item: CatalogImpactDocument }) => row.item.documentId;
}
