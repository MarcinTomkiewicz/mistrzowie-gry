import { Component, input } from '@angular/core';

import { PriceValue } from '../../../common/price-value/price-value';
import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../../core/configs/commercial-pages.config';
import { CATALOG_NUMERIC_PRICE_PARAMETERS, type CatalogPriceEntry } from '../../../core/types/commercial-catalog';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-context-prices',
  imports: [PriceValue],
  template: `
    @let copy = i18n.copy();
    @if (entries().length) {
      <ul class="m-0 p-0 flex-col-start-stretch gap-xs">
        @for (entry of entries(); track entry.id) {
          <li class="li--unset">
            @if (entry.label) { <strong>{{ entry.label }}</strong> }
            @if (entry.price; as price) {
              <app-price-value [price]="price" [locale]="locale" [precisePercentage]="true" />
            }
            <div class="flex-row-start-center flex-wrap gap-xs muted-text">
              <small>{{ copy.chargeModes[entry.chargeMode] }}</small>
              @if (entry.price && entry.chargeMode !== 'reference') {
                <small>{{ informational() || entry.status === 'planned' ? copy.informationalRate : copy.billingRate }}</small>
              }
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
              @let maxTravel = entry.parameters.maxTravelMinutes;
              @if (maxTravel !== undefined) {
                <small>{{ copy.maxTravelMinutes }}: {{ maxTravel ?? copy.noTravelLimit }}</small>
              }
              @if (entry.parameters.baseQuantitySource; as source) {
                <small>{{ copy.baseQuantitySource }}: {{ i18n.quantitySources()[source] }}</small>
              }
            </div>
          </li>
        }
      </ul>
    }
  `,
})
export class CatalogContextPrices {
  readonly entries = input.required<readonly CatalogPriceEntry[]>();
  readonly informational = input(false);
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly locale = COMMERCIAL_PAGE_DEFAULT_LOCALE;
  protected readonly numericParameters = CATALOG_NUMERIC_PRICE_PARAMETERS;
}
