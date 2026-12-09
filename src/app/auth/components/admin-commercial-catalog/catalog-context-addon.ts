import { Component, computed, input } from '@angular/core';

import { AccordionModule } from 'primeng/accordion';

import { RichContent } from '../../../common/rich-content/rich-content';
import { STATUS_BADGE_CLASS } from '../../../core/configs/badge-class.config';
import type { CatalogAddon, CatalogContext } from '../../../core/types/commercial-catalog';
import { CatalogContextPrices } from './catalog-context-prices';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-context-addon',
  imports: [AccordionModule, CatalogContextPrices, RichContent],
  template: `
    @let copy = i18n.copy();
    @let item = addon();
    @let policy = item.data.addonPolicy;
    @let rules = ruleSources();
    <article class="mg-card flex-col-start-stretch gap-xs w-100 min-w-0">
      <div class="flex-row-between-center flex-wrap gap-xs">
        <strong class="text-wrap-anywhere">{{ item.data.name }}</strong>
        <span [class]="'tag-badge ' + (policy.availability === 'unavailable' ? badgeClass.archived : badgeClass.active)">
          {{ copy.availability[policy.availability] }}
        </span>
      </div>
      <div class="flex-row-start-center flex-wrap gap-sm muted-text">
        <small>{{ i18n.quantitySources()[policy.quantitySource] }}</small>
        @if (policy.availability === 'included') {
          @if (policy.includedLimit !== null) {
            <small>{{ copy.includedLimit }} {{ policy.includedLimit }}</small>
          } @else {
            <small>{{ copy.noIncludedLimit }}</small>
          }
        }
      </div>
      <app-catalog-context-prices [entries]="item.data.prices" [informational]="policy.availability !== 'paid'" />
      @if (item.data.description || policy.defaultSelected || rules?.categoryRuleId || rules?.productRuleId) {
        <p-accordion>
          <p-accordion-panel value="details">
            <p-accordion-header>{{ copy.contextDetails }}</p-accordion-header>
            <p-accordion-content>
              @if (item.data.description; as description) {
                <app-rich-content [content]="description" />
              }
              @if (policy.defaultSelected) { <p class="m-0">{{ copy.defaultSelected }}</p> }
              @if (rules?.categoryRuleId) { <p class="m-0">{{ copy.appliedCategoryRule }}</p> }
              @if (rules?.productRuleId) { <p class="m-0">{{ copy.appliedProductRule }}</p> }
            </p-accordion-content>
          </p-accordion-panel>
        </p-accordion>
      }
    </article>
  `,
})
export class CatalogContextAddon {
  readonly addon = input.required<CatalogAddon | CatalogContext['addons'][number]>();
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly badgeClass = STATUS_BADGE_CLASS;
  protected readonly ruleSources = computed(() => {
    const item = this.addon();
    return 'categoryRuleId' in item ? item : null;
  });
}
