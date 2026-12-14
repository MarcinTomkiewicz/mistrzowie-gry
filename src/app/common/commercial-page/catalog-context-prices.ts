import { Component, input } from '@angular/core';

import { PriceValue } from '../price-value/price-value';
import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../core/configs/commercial-pages.config';
import {
  CATALOG_NUMERIC_PRICE_PARAMETERS, type CatalogPriceEntry, type CatalogQuantityOption,
} from '../../core/types/commercial-catalog';
import type { MaterializedPrice, MaterializedTaxMode } from '../../core/types/commercial-materialized';
import { createCommercialPricingI18n } from '../../core/translations/commercial-pricing.i18n';

@Component({
  selector: 'app-catalog-context-prices',
  imports: [PriceValue],
  template: `
    @let copy = i18n.copy();
    @if (entries().length) {
      <ul class="m-0 p-0 flex-col-start-stretch gap-xs">
        @for (entry of entries(); track entry.id) {
          <li class="li--unset">
            <strong>{{ $index + 1 }}. {{ entry.label || copy.priceVariant }}</strong>
            @if (entry.price; as price) {
              <app-price-value [price]="price" [locale]="locale()" [accent]="accent()" [precisePercentage]="true" />
            } @else if ('referenceCalculation' in entry) {
              <span>{{ copy.perMeeting }} - {{ variantLabel(entry.referenceCalculation.sourceVariantId) }}</span>
            } @else {
              <span>{{ i18n.values().notAvailable }}</span>
            }
            <div class="flex-row-start-center flex-wrap gap-xs muted-text">
              <small>{{ copy.chargeModes[entry.chargeMode] }}</small>
              <small>{{ informational() || entry.status === 'planned' || entry.chargeMode === 'reference'
                ? copy.informationalRate : copy.billingRate }}</small>
              @if (entry.id === selectedId()) { <small>{{ copy.selectedVariant }}</small> }
              @if (entry.primary) { <small>{{ copy.primary }}</small> }
              @if (entry.status === 'planned') { <small>{{ i18n.priceStatuses().planned }}</small> }
              @if (entry.billingPeriod; as period) { <small>{{ i18n.billingPeriods()[period] }}</small> }
              @if (entry.quantityRange; as range) {
                <small>{{ i18n.tierSources()[range.source] }} {{ range.min }} - {{ range.max ?? '∞' }}</small>
              }
              @for (key of numericParameters; track key) {
                @let value = entry.parameters[key];
                @if (value !== undefined) { <small>{{ copy[key] }}: {{ value }}</small> }
              }
              @if (entry.parameters.frequency; as frequency) {
                <small>{{ copy.frequency }}: {{ i18n.frequencyLabel(frequency) }}</small>
              }
            </div>
          </li>
        }
      </ul>
      @if (taxMode(); as tax) {
        <small class="muted-text">{{ i18n.price().footnotes[tax === 'audience_dependent' ? 'both' : tax] }}</small>
      }
      @for (option of quantityOptions(); track option.priceVariantId) {
        <small>
          {{ option.priceVariantId === null ? copy.quantityRange : variantLabel(option.priceVariantId) }} -
          {{ i18n.quantitySources()[option.quantitySource] }} -
          {{ option.integerOnly ? copy.integerOnly : copy.fractional }}
        </small>
      }
    }
  `,
})
export class CatalogContextPrices {
  readonly entries = input.required<readonly (CatalogPriceEntry | MaterializedPrice)[]>();
  readonly quantityOptions = input<readonly CatalogQuantityOption[]>([]);
  readonly informational = input(false);
  readonly selectedId = input<string | null>(null);
  readonly taxMode = input<MaterializedTaxMode>();
  readonly locale = input<string>(COMMERCIAL_PAGE_DEFAULT_LOCALE);
  readonly accent = input(false);
  protected readonly i18n = createCommercialPricingI18n();
  protected readonly numericParameters = CATALOG_NUMERIC_PRICE_PARAMETERS;

  protected variantLabel(id: string): string {
    return this.i18n.variantLabel(this.entries(), id);
  }
}
