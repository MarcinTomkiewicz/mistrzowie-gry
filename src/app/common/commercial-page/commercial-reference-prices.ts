import { Component, input } from '@angular/core';

import { createCommonDurationUnitI18n } from '../../core/translations/common.i18n';
import { createCommercialPricingI18n } from '../../core/translations/commercial-pricing.i18n';
import { CATALOG_MEALS, type CatalogPolicy } from '../../core/types/commercial-catalog';
import type { MaterializedPrice, MaterializedReference } from '../../core/types/commercial-materialized';
import { CatalogContextPrices } from './catalog-context-prices';

@Component({
  selector: 'app-commercial-reference-prices',
  imports: [CatalogContextPrices],
  templateUrl: './commercial-reference-prices.html',
  host: { class: 'flex-col-start-stretch gap-xs min-w-0 text-wrap-anywhere' },
})
export class CommercialReferencePrices {
  readonly product = input.required<MaterializedReference>();
  readonly locale = input.required<string>();
  readonly entries = input<MaterializedPrice[]>([]);
  readonly accent = input(false);
  readonly showPolicy = input(true);
  readonly showIncluded = input(false);

  protected readonly i18n = createCommercialPricingI18n();
  protected readonly minutes = createCommonDurationUnitI18n();
  protected readonly meals = CATALOG_MEALS;

  protected policyDetails(policy: CatalogPolicy, prices: MaterializedPrice[]) {
    return this.i18n.policyDetails(policy, id => this.i18n.variantLabel(prices, id));
  }
}
