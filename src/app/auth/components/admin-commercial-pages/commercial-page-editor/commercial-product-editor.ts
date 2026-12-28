import { Component, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { IftaLabelModule } from 'primeng/iftalabel';
import { SelectModule } from 'primeng/select';

import { CommercialPageCatalog } from '../../../../core/facades/commercial-pages/commercial-page-catalog';
import type { CommercialReferenceForm } from '../../../../core/types/commercial-page-editor-form';
import { createCommercialCatalogI18n } from '../../admin-commercial-catalog/commercial-catalog.i18n';
import { createAdminCommercialPagesI18n } from '../admin-commercial-pages.i18n';
import { CommercialProductSummary } from './commercial-product-summary';

@Component({
  selector: 'app-commercial-product-editor',
  imports: [ReactiveFormsModule, IftaLabelModule, SelectModule, CommercialProductSummary],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-product-editor.html',
})
export class CommercialProductEditor {
  readonly form = input.required<CommercialReferenceForm>();
  readonly controlId = input.required<string>();
  readonly inline = input(false);

  protected readonly catalog = inject(CommercialPageCatalog);
  protected readonly i18n = createAdminCommercialPagesI18n();
  protected readonly pricing = createCommercialCatalogI18n();

  protected contexts() {
    return [
      { value: null, label: this.i18n.references().categoryContext },
      ...this.catalog.products.map(item => ({ value: item.id, label: item.data.name })),
    ];
  }

  protected items() {
    const context = this.form().controls.contextProductId.value;
    const products = context === null ? this.catalog.products : [];
    const kinds = this.i18n.productKind();
    return [...products, ...this.catalog.addons(context)].map(item => ({
      value: item.id, label: `${kinds[item.kind]} - ${item.data.name}`,
    }));
  }

  protected variants() {
    const prices = this.catalog.item(this.form())?.data.prices ?? [];
    return [
      { value: null, label: this.i18n.references().allPrices },
      ...prices.map(price => ({ value: price.id, label: this.pricing.variantLabel(prices, price.id) })),
    ];
  }

  protected descriptions() {
    return [
      { id: null, name: this.i18n.references().noDescription },
      ...this.catalog.descriptions(this.form()),
    ];
  }
}
