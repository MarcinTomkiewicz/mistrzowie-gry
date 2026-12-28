import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';

import type { MaterializedReference } from '../../core/types/commercial-materialized';
import type { CommercialLayoutField } from '../../core/types/commercial-page-builder';
import { commercialFieldPresentation } from '../../core/domain/commercial-pages/commercial-product-fields';
import { createCommercialPageI18n } from '../../core/translations/commercial-pages.i18n';
import { ExpandableText } from '../expandable-text/expandable-text';
import { createCommercialPricingI18n } from '../../core/translations/commercial-pricing.i18n';
import { CommercialReferencePrices } from './commercial-reference-prices';

@Component({
  selector: 'app-commercial-product-field-value',
  imports: [ExpandableText, CommercialReferencePrices],
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-product-field-value.html',
})
export class CommercialProductFieldValue {
  readonly product = input.required<MaterializedReference>();
  readonly field = input.required<CommercialLayoutField>();
  readonly locale = input.required<string>();
  readonly mixedTax = input.required<boolean>();
  readonly priceAccent = input(false);
  readonly richContentSectionSpacing = input(true);

  protected readonly i18n = createCommercialPageI18n();

  private readonly pricing = createCommercialPricingI18n();
  protected readonly presentation = computed(() =>
    commercialFieldPresentation(this.product(), this.field(), this.i18n, this.pricing, this.locale()),
  );
}
