import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';

import type { MaterializedReference } from '../../core/types/commercial-materialized';
import type {
  CommercialProductCollectionCardsBlock as CommercialProductCollectionCardsBlockModel,
  CommercialLayoutField,
} from '../../core/types/commercial-page-builder';
import {
  commercialFieldsForProduct,
  commercialProductFieldLabel,
} from '../../core/domain/commercial-pages/commercial-product-collection';
import { createCommercialPageI18n } from '../../core/translations/commercial-pages.i18n';
import { CommercialProductFieldValue } from './commercial-product-field-value';

@Component({
  selector: 'app-commercial-product-collection-cards',
  imports: [CommercialProductFieldValue],
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-product-collection-cards.html',
})
export class CommercialProductCollectionCards {
  readonly block =
    input.required<CommercialProductCollectionCardsBlockModel>();
  readonly products = input.required<readonly MaterializedReference[]>();
  readonly locale = input.required<string>();
  readonly mixedTax = input.required<boolean>();
  private readonly i18n = createCommercialPageI18n();

  protected readonly cards = computed(() =>
    this.products().map(product => ({
      product,
      fields: commercialFieldsForProduct(this.block().fields, product.id),
    })),
  );

  protected hasNameLabel(field: CommercialLayoutField, product: MaterializedReference): boolean {
    return field.label !== null || field.labelOverrides.some(item => item.productId === product.id);
  }

  protected labelFor(
    field: CommercialLayoutField,
    product: MaterializedReference,
  ): string {
    return commercialProductFieldLabel(
      field,
      product.id,
      this.i18n.productFieldLabel(field.key),
    );
  }
}
