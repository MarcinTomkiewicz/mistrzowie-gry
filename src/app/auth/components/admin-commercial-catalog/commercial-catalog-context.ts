import { Component, computed, inject, input, output, type OnDestroy, type OnInit, ChangeDetectionStrategy } from '@angular/core';

import { AccordionModule } from 'primeng/accordion';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import type { CatalogServicePreset } from '../../../core/types/catalog-service-parameters';
import {
  CATALOG_LOGISTICS_PURPOSES, type CatalogAddon, type CatalogContextRequest, type CatalogSettlementPartyReference, type CatalogVersion,
} from '../../../core/types/commercial-catalog';
import { CatalogContextAddon } from './catalog-context-addon';
import { CatalogContextDescriptions } from './catalog-context-descriptions';
import { CatalogContextParameters } from './catalog-context-parameters';
import { CatalogContextPrices } from './catalog-context-prices';
import type { CatalogTariffLinks } from './catalog-list-rows';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

export type CatalogPreviewSelection =
  | { kind: 'context'; request: CatalogContextRequest; name: string }
  | {
    kind: 'addon';
    entry: CatalogAddon;
    tariff: CatalogTariffLinks | null;
    version: CatalogVersion;
    settlementParties: CatalogSettlementPartyReference[];
    servicePresets: readonly CatalogServicePreset[];
  };

@Component({
  selector: 'app-commercial-catalog-context',
  imports: [
    AccordionModule, ButtonModule, DialogModule, LoadingOverlay,
    CatalogContextAddon, CatalogContextDescriptions, CatalogContextParameters, CatalogContextPrices,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-catalog-context.html',
})
export class CommercialCatalogContext implements OnInit, OnDestroy {
  private readonly facade = inject(CommercialCatalogFacade);
  readonly selection = input.required<CatalogPreviewSelection>();
  readonly closed = output<void>();

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly context = this.facade.context;
  protected readonly title = computed(() => {
    const selection = this.selection();
    const copy = this.i18n.copy();
    if (selection.kind === 'addon') {
      return `${selection.tariff ? copy.tariffPreview : copy.addonPreview} - ${copy.versions[selection.version]}`;
    }

    const context = this.context();
    const name = context?.status === 'ready'
      ? context.value.product?.data.name ?? context.value.category.data.name : selection.name;
    const preview = selection.request.productId ? copy.productPreview : copy.categoryPreview;
    return `${preview} - ${name} - ${copy.versions[selection.request.state]}`;
  });
  protected readonly addons = computed(() => {
    const context = this.context();
    const addons = context?.status === 'ready' ? context.value.addons : [];
    return {
      available: addons.filter(({ data }) => data.addonPolicy.availability !== 'unavailable'),
      unavailable: addons.filter(({ data }) => data.addonPolicy.availability === 'unavailable'),
    };
  });

  protected readonly logistics = computed(() => {
    const context = this.context();
    if (context?.status !== 'ready') return [];
    const { logistics, logisticsPolicies } = context.value;
    return CATALOG_LOGISTICS_PURPOSES.map((purpose) => {
      const tariffs = logistics.filter((tariff) => tariff.logisticsPurpose === purpose);
      const policies = logisticsPolicies.filter(({ data }) => data.purpose === purpose).map(({ id, data }) => ({
        id, data,
        bands: data.mealBands.map((band) => {
          const tariff = tariffs.find((item) => item.id === band.itemId);
          if (!tariff) throw new TypeError(`Missing logistics tariff ${band.itemId} for purpose ${purpose}.`);
          return {
            ...band,
            tariff: tariff.data.name,
            variant: this.i18n.variantLabel(tariff.resolvedPrices, band.priceVariantId),
          };
        }),
      }));
      return { purpose, tariffs, policies };
    }).filter(({ tariffs, policies }) => tariffs.length || policies.length);
  });

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    if (this.selection().kind === 'context') this.facade.clearContext();
  }

  protected load(): void {
    const selection = this.selection();
    if (selection.kind === 'context') this.facade.resolve(selection.request);
  }
}
