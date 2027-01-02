import {
  Component,
  computed,
  input,
  ChangeDetectionStrategy,
} from '@angular/core';

import { commercialPricePresentation } from '../../core/domain/commercial-pages/commercial-price-presentation';
import { createCommercialPageI18n } from '../../core/translations/commercial-pages.i18n';
import { createCommercialPricingI18n } from '../../core/translations/commercial-pricing.i18n';
import { CATALOG_MEALS } from '../../core/types/commercial-catalog';
import type { MaterializedReference } from '../../core/types/commercial-materialized';
import type { CommercialPriceGroup } from '../../core/types/commercial-page-presentation';
import { PriceValue } from '../price-value/price-value';

@Component({
  selector: 'app-commercial-reference-prices',
  imports: [PriceValue],
  templateUrl: './commercial-reference-prices.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'flex-col-start-stretch gap-sm min-w-0 text-wrap-break-word' },
})
export class CommercialReferencePrices {
  readonly product = input.required<MaterializedReference>();
  readonly groups = input.required<readonly CommercialPriceGroup[]>();
  readonly locale = input.required<string>();
  readonly mixedTax = input.required<boolean>();
  readonly accent = input(false);
  readonly nameVisible = input(true);

  private readonly page = createCommercialPageI18n();
  protected readonly i18n = createCommercialPricingI18n();
  protected readonly meals = CATALOG_MEALS;
  protected readonly rows = computed(() =>
    this.groups().map((group) =>
      commercialPricePresentation(
        group,
        this.product(),
        this.mixedTax(),
        this.i18n,
        this.page,
        this.locale(),
        this.nameVisible(),
      ),
    ),
  );
}
