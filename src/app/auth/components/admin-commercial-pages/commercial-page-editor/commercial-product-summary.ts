import { Component, inject, input, ChangeDetectionStrategy } from '@angular/core';

import { CommercialPageCatalog } from '../../../../core/facades/commercial-pages/commercial-page-catalog';
import type { CommercialReferenceForm } from '../../../../core/types/commercial-page-editor-form';
import { createCommercialCatalogI18n } from '../../admin-commercial-catalog/commercial-catalog.i18n';
import { CatalogContextParameters } from '../../admin-commercial-catalog/catalog-context-parameters';
import { CatalogContextPrices } from '../../admin-commercial-catalog/catalog-context-prices';
import { createAdminCommercialPagesI18n } from '../admin-commercial-pages.i18n';

@Component({
  selector: 'app-commercial-product-summary',
  imports: [CatalogContextParameters, CatalogContextPrices],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-product-summary.html',
})
export class CommercialProductSummary {
  readonly form = input.required<CommercialReferenceForm>();
  protected readonly catalog = inject(CommercialPageCatalog);
  protected readonly i18n = createAdminCommercialPagesI18n();
  protected readonly pricing = createCommercialCatalogI18n();

  protected contextName(id: string) {
    return this.catalog.products.find(item => item.id === id)?.data.name;
  }
}
