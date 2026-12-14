import { JsonPipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { provideTranslocoScope } from '@jsverse/transloco';

import { CommercialTableBlock } from '../../../common/commercial-page/commercial-table-block';
import { RichContent } from '../../../common/rich-content/rich-content';
import { RichContentInline } from '../../../common/rich-content/rich-content-inline';
import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../../core/configs/commercial-pages.config';
import { createCommercialPageI18n } from '../../../core/translations/commercial-pages.i18n';
import { CATALOG_MEALS, type CatalogMealBand, type CatalogPolicy } from '../../../core/types/commercial-catalog';
import type {
  MaterializedContent, MaterializedPageSection, MaterializedPrice, MaterializedReference, SharedItemValue,
} from '../../../core/types/commercial-materialized';
import type { CommercialCardsBlock } from '../../../core/types/commercial-page-builder';
import { compareByPosition } from '../../../core/utils/compare-by-position';
import { formatNumber } from '../../../core/utils/number-format';
import { createAdminCommercialPagesI18n } from '../admin-commercial-pages/admin-commercial-pages.i18n';
import { CatalogContextDescriptions } from './catalog-context-descriptions';
import { CatalogContextParameters } from './catalog-context-parameters';
import { CatalogContextPrices } from './catalog-context-prices';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

type Block = MaterializedPageSection['blocks'][number];
type Field = Extract<Block, { type: 'product_collection' }>['fields'][number];

@Component({
  selector: 'app-catalog-impact-content',
  imports: [
    JsonPipe, NgTemplateOutlet, CommercialTableBlock, RichContent, RichContentInline,
    CatalogContextDescriptions, CatalogContextParameters, CatalogContextPrices,
  ],
  providers: [provideTranslocoScope('adminCommercialPages', 'commercialPages')],
  templateUrl: './catalog-impact-content.html',
  host: { class: 'flex-col-start-stretch gap-sm min-w-0 text-wrap-anywhere' },
})
export class CatalogImpactContent {
  readonly content = input.required<MaterializedContent>();
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly editor = createAdminCommercialPagesI18n();
  private readonly page = createCommercialPageI18n();
  protected readonly meals = CATALOG_MEALS;
  protected readonly blockLabels = computed(() => ({
    ...this.editor.blockType(), cards: this.i18n.labels().cards, table: this.i18n.labels().table, faq: this.editor.commonNav().faq,
  }));
  protected readonly document = computed(() => {
    const content = this.content();
    if ('items' in content) return { ...content, items: ordered(content.items) };
    return {
      ...content,
      products: ordered(content.products),
      sections: ordered(content.sections).map((section) => ({
        ...section, blocks: ordered(section.blocks).map(orderedBlock),
      })),
    };
  });

  protected readonly products = computed(() => {
    const document = this.document();
    return new Map('products' in document ? document.products.map((item) => [item.id, item] as const) : []);
  });

  private readonly tariffs = computed(() => {
    const document = this.document();
    const references = 'items' in document
      ? document.items
      : [...document.products, ...document.sections.flatMap(({ blocks }) =>
        blocks.flatMap((block) => block.type === 'cards' ? block.items : []))];
    return references.filter((item): item is MaterializedReference =>
      'catalogId' in item && item.data.classification === 'logistics');
  });

  protected cardLayout({ orientation, columns }: CommercialCardsBlock['presentation']): string {
    const labels = this.editor.cards();
    return `${labels.cardOrientation}: ${this.editor.cardOrientation()[orientation]} - ${labels.columnCount}: ${columns}`;
  }

  protected referenceDetails(item: MaterializedReference) {
    const { taxDisplayMode, priceVariantId, descriptionId } = item;
    return {
      item,
      tax: this.i18n.publicationTax()[taxDisplayMode],
      variant: priceVariantId && identified(this.i18n.variantLabel(item.data.prices, priceVariantId), priceVariantId),
      description: descriptionId && this.descriptionLabel(item, descriptionId),
    };
  }

  protected policyDetails(policy: CatalogPolicy, prices: readonly MaterializedPrice[]): string[] {
    const copy = this.i18n.copy();
    const values = this.i18n.values();
    const { availability, defaultSelected, quantitySource, includedQuantity } = policy;
    const lines = [
      `${copy.availability[availability]} - ${this.i18n.quantitySources()[quantitySource]}`,
      `${copy.defaultSelected}: ${defaultSelected ? values.yes : values.no}`,
    ];
    if (includedQuantity) {
      const { billingPeriod, multiplier, maxUnits, priceVariantId } = includedQuantity;
      const limit = quantitySource === 'participants_per_facilitator' ? copy.addonPolicy.groupMax : copy.addonPolicy.maxUnits;
      const variant = priceVariantId
        ? identified(prices.find((entry) => entry.id === priceVariantId)?.label, priceVariantId)
        : values.notApplicable;
      lines.push(
        `${copy.period}: ${this.i18n.agreementPeriods()[billingPeriod]}`,
        `${copy.addonPolicy.multiplier}: ${multiplier} - ${limit}: ${maxUnits ?? copy.openTier}`,
        `${copy.priceVariant}: ${variant}`,
      );
    }
    return lines;
  }

  protected productLabel(id: string): string {
    return identified(this.products().get(id)?.presentationName, id);
  }

  protected descriptionLabel(reference: MaterializedReference | undefined, id: string | null): string {
    if (id === null) return this.i18n.values().notAvailable;
    return identified(reference?.data.descriptions.find((entry) => entry.id === id)?.name, id);
  }

  protected fieldLabel(field: Field): string {
    switch (field.key) {
      case 'meetings': return this.i18n.copy().meetingsAndCooperation;
      case 'facilitators': return this.i18n.labels().facilitatorCount;
      default: return this.page.productFieldLabel(field.key);
    }
  }

  protected comparisonField(fields: readonly Field[], id: string): string {
    const field = fields.find((entry) => entry.id === id);
    return field ? identified(field.label ?? this.fieldLabel(field), id) : id;
  }

  protected tariffLabel({ itemId, priceVariantId }: CatalogMealBand): string {
    const tariffs = this.tariffs().filter((item) => item.catalogId === itemId);
    const tariff = tariffs.find((item) => item.data.prices.some((entry) => entry.id === priceVariantId));
    const variant = tariff?.data.prices.find((entry) => entry.id === priceVariantId);
    return `${identified((tariff ?? tariffs[0])?.data.name, itemId)} - ${identified(variant?.label, priceVariantId)}`;
  }

  protected sharedValues(value: SharedItemValue): string[] {
    const labels = this.i18n.values();
    if (value === null) return [labels.notProvided];
    if (typeof value === 'string') return [value];
    if (typeof value === 'boolean') return [value ? labels.yes : labels.no];
    if (typeof value === 'number') {
      return [formatNumber(value, COMMERCIAL_PAGE_DEFAULT_LOCALE, { maximumFractionDigits: 20 })];
    }
    const entries = Object.entries(value);
    if (!entries.length) return [labels.notAvailable];
    return entries.flatMap(([key, child]) => {
      const label = Array.isArray(value) ? `${this.i18n.labels().item} ${Number(key) + 1}` : key;
      return this.sharedValues(child).map((line) => `${label}: ${line}`);
    });
  }
}

function identified(name: string | null | undefined, id: string): string {
  return name ? `${name} (${id})` : id;
}

function ordered<T extends { position: number }>(items: readonly T[]): T[] {
  return [...items].sort(compareByPosition);
}

function orderedBlock(block: Block): Block {
  switch (block.type) {
    case 'rich_text': return block;
    case 'buttons': return { ...block, buttons: ordered(block.buttons) };
    case 'faq': return { ...block, items: ordered(block.items) };
    case 'cards': return { ...block, items: ordered(block.items) };
    case 'table': return { ...block, columns: ordered(block.columns), rows: ordered(block.rows) };
    case 'product_collection': {
      const presentation = block.presentation;
      return {
        ...block, fields: ordered(block.fields),
        presentation: presentation.type === 'comparison_table' ? {
          ...presentation,
          sections: ordered(presentation.sections).map((section) => ({ ...section, rows: ordered(section.rows) })),
        } : presentation,
      };
    }
  }
}
