import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';

import type { MaterializedReference } from '../../core/types/commercial-materialized';
import type {
  CommercialLayoutField,
} from '../../core/types/commercial-page-builder';
import {
  commercialProductFieldLabel,
  commercialFieldsForProduct,
} from '../../core/domain/commercial-pages/commercial-product-collection';
import { createCommercialPageI18n } from '../../core/translations/commercial-pages.i18n';
import { CommercialProductFieldValue } from './commercial-product-field-value';

@Component({
  selector: 'app-commercial-product-comparison-value',
  imports: [CommercialProductFieldValue],
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-product-comparison-value.html',
})
export class CommercialProductComparisonValue {
  readonly product = input.required<MaterializedReference>();
  readonly fields = input.required<readonly CommercialLayoutField[]>();
  readonly locale = input.required<string>();
  readonly mixedTax = input.required<boolean>();

  protected readonly i18n = createCommercialPageI18n();

  protected readonly visibleFields = computed(() =>
    commercialFieldsForProduct(this.fields(), this.product().id),
  );

  protected showLabel(field: CommercialLayoutField): boolean {
    return this.fields().length > 1 || field.labelOverrides.some(item => item.productId === this.product().id);
  }

  protected label(field: CommercialLayoutField): string {
    return commercialProductFieldLabel(
      field,
      this.product().id,
      this.i18n.productFieldLabel(field.key),
    );
  }
}
