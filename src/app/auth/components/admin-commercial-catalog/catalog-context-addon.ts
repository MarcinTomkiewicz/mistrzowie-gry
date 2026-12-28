import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';

import { AccordionModule } from 'primeng/accordion';

import { STATUS_BADGE_CLASS } from '../../../core/configs/badge-class.config';
import type { CatalogAddon, CatalogContext, CatalogLogisticsPolicy, CatalogSettlementPartyReference } from '../../../core/types/commercial-catalog';
import { CatalogContextDescriptions } from './catalog-context-descriptions';
import { CatalogContextParameters, type CatalogParameterSummary } from './catalog-context-parameters';
import { CatalogContextPrices } from './catalog-context-prices';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-context-addon',
  imports: [AccordionModule, CatalogContextDescriptions, CatalogContextParameters, CatalogContextPrices],
  changeDetection: ChangeDetectionStrategy.Eager,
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
        @if (policy.includedQuantity; as included) {
          <small>{{ copy.addonPolicy.multiplier }}: {{ included.multiplier }}</small>
          <small>
            {{ policy.quantitySource === 'participants_per_facilitator' ? copy.addonPolicy.groupMax : copy.addonPolicy.maxUnits }}:
            {{ included.maxUnits ?? copy.openTier }}
          </small>
          <small>{{ copy.period }}: {{ i18n.agreementPeriods()[included.billingPeriod] }}</small>
          <small>{{ copy.priceVariant }}: {{ included.priceVariantId
            ? i18n.variantLabel(prices(), included.priceVariantId) : i18n.values().notApplicable }}</small>
        }
      </div>
      <app-catalog-context-prices [entries]="prices()" [informational]="policy.availability !== 'paid'" />
      @if (settlementParties().length) {
        <div class="flex-col-start-stretch gap-xs">
          <strong>{{ copy.settlementParties.label }}</strong>
          <div class="flex-row-start-center flex-wrap gap-xs">
            @for (party of settlementParties(); track party.id) {
              <span class="tag-badge text-wrap-anywhere">{{ party.name }}</span>
            }
          </div>
        </div>
      }
      <app-catalog-context-descriptions [descriptions]="item.data.descriptions" />
      @if (item.data.classification !== 'logistics') {
        <app-catalog-context-parameters [summary]="parameters()" />
      }
      @if (policies().length) {
        <strong>{{ copy.logisticsPolicies.label }}</strong>
        @for (linked of policies(); track linked.id) {
          <span class="text-wrap-anywhere">{{ i18n.policyLabel(linked) }}</span>
        }
      }
      @if (policy.defaultSelected || rules?.categoryRuleId || rules?.productRuleId) {
        <p-accordion>
          <p-accordion-panel value="details">
            <p-accordion-header>{{ copy.contextDetails }}</p-accordion-header>
            <p-accordion-content>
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
  readonly settlementParties = input.required<readonly CatalogSettlementPartyReference[]>();
  readonly policies = input<readonly CatalogLogisticsPolicy[]>([]);
  readonly parameters = input.required<CatalogParameterSummary>();
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly badgeClass = STATUS_BADGE_CLASS;
  protected readonly prices = computed(() => {
    const item = this.addon();
    return 'resolvedPrices' in item ? item.resolvedPrices : item.data.prices;
  });
  protected readonly ruleSources = computed(() => {
    const item = this.addon();
    return 'categoryRuleId' in item ? item : null;
  });
}
