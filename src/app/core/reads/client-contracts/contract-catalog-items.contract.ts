import { isCatalogName } from '../../domain/commercial-catalog/catalog-names';
import { hasRichContent } from '../../domain/rich-content/rich-content';
import { CATALOG_SERVICE_PRESET_KINDS } from '../../types/catalog-service-parameters';
import {
  CATALOG_MAX_DICTIONARY_NAME,
  type CatalogCategory,
  type CatalogContext,
  type CatalogPriceEntry,
  type CatalogQuantityOption,
  type CatalogResolvedAddon,
  type CatalogResolvedPriceEntry,
  type CatalogResolvedProduct,
} from '../../types/commercial-catalog';
import type { ContractCatalogContext } from '../../types/contract-catalog-context';
import type { AgreementSource } from '../../types/contract-catalog-line';
import { assertEdgeContract } from '../../utils/edge-contract';
import { equalJson } from '../../utils/equal-json';
import { assertResolvedCatalogItems } from '../commercial-catalog/catalog-context.contract';

function matchesResolvedPrice(
  raw: CatalogPriceEntry,
  resolved: CatalogResolvedPriceEntry,
): boolean {
  if (raw.chargeMode !== 'reference') return equalJson(raw, resolved);
  // Only the server derives the price. All other fields survive resolution.
  return (
    resolved.chargeMode === 'reference' &&
    raw.id === resolved.id &&
    raw.label === resolved.label
  );
}

function quantitySource({
  price,
  quantityRange,
}: CatalogResolvedPriceEntry): CatalogQuantityOption['quantitySource'] {
  if (quantityRange) return quantityRange.source;
  if (!('unit' in price)) return 'one';
  switch (price.unit) {
    case 'session':
      return 'sessions';
    case 'participant':
      return 'participants';
    case 'facilitator':
      return 'facilitators';
    case 'hour':
      return 'hours';
    case 'facilitator_hour':
      return 'facilitator_hours';
    case 'day':
      return 'days';
    case 'night':
      return 'nights';
    case 'kilometer':
      return 'kilometers';
    case 'piece':
    case 'half_day':
      return 'manual';
    default:
      return 'one';
  }
}

export function assertPublishedItem(
  item: CatalogResolvedProduct | CatalogResolvedAddon,
  path: string,
): asserts item is AgreementSource {
  const { data, resolvedParameters, resolvedPrices, settlementParties } = item;
  assertEdgeContract(
    isCatalogName(data.name, CATALOG_MAX_DICTIONARY_NAME) &&
      data.descriptions.every(
        (description) =>
          description.archived ||
          (hasRichContent(description.content) &&
            !description.name.includes('[PH]') &&
            !JSON.stringify(description.content).includes('[PH]')),
      ),
    path,
    'a published item with complete active descriptions',
  );
  if (item.kind === 'addon') {
    const { availability } = item.data.addonPolicy;
    assertEdgeContract(
      'logisticsPurpose' in item
        ? item.logisticsPurpose === 'client_charge' &&
            data.classification === 'logistics' &&
            item.categoryRuleId === null &&
            item.productRuleId === null &&
            (availability === 'paid' || availability === 'client_provided') &&
            data.prices.every((price) => price.chargeMode !== 'reference')
        : data.classification !== 'logistics' && availability !== 'unavailable',
      path,
      'an available add-on or client tariff',
    );
  }
  const partyIds = new Set(data.settlementPartyIds);
  assertEdgeContract(
    partyIds.size === settlementParties.length &&
      settlementParties.every(({ id }) => partyIds.has(id)),
    path,
    'the settlement parties assigned to this item',
  );
  assertEdgeContract(
    CATALOG_SERVICE_PRESET_KINDS.every((key) => {
      const selection = data[key];
      return selection.mode === 'custom' || selection.mode === 'not_applicable'
        ? equalJson(selection.value, resolvedParameters[key])
        : true;
    }) && equalJson(data.facilitators, resolvedParameters.facilitators),
    path,
    'resolved service parameters consistent with explicit values',
  );
  assertEdgeContract(
    data.prices.every((raw, i) => matchesResolvedPrice(raw, resolvedPrices[i])),
    path,
    'corresponding raw and resolved prices in the same order',
  );
  if (
    item.kind === 'product' ||
    data.addonPolicy?.availability === 'paid' ||
    (data.addonPolicy?.availability === 'included' &&
      data.classification !== 'standard')
  ) {
    assertEdgeContract(
      data.prices.some((entry) => entry.status === 'active' && entry.primary),
      path,
      'an active primary chargeable price',
    );
  }
  if (item.kind === 'product') {
    const variants = new Map(resolvedPrices.map((entry) => [entry.id, entry]));
    const tier = resolvedPrices.find((entry) => entry.quantityRange !== null);
    assertEdgeContract(
      item.quantityOptions.every((option) => {
        const variant =
          option.priceVariantId === null
            ? tier
            : variants.get(option.priceVariantId);
        return (
          variant !== undefined &&
          quantitySource(variant) === option.quantitySource
        );
      }),
      path,
      'quantity sources matching the selected variants or tiers',
    );
  }
}

function ordered(
  items: readonly (CatalogResolvedProduct | CatalogResolvedAddon)[],
): boolean {
  return items.every(({ data, id }, index) => {
    const previous = items[index - 1];
    return (
      !previous ||
      previous.data.position < data.position ||
      (previous.data.position === data.position && previous.id < id)
    );
  });
}

export function assertContractCatalogItems(
  context: Pick<
    CatalogContext,
    'product' | 'addons' | 'logistics' | 'logisticsPolicies'
  > & { category: CatalogCategory | null; products: CatalogResolvedProduct[] },
  path: string,
): asserts context is Pick<
  ContractCatalogContext,
  | 'product'
  | 'category'
  | 'products'
  | 'addons'
  | 'logistics'
  | 'logisticsPolicies'
> {
  const { category, products, product, addons, logisticsPolicies } = context;
  assertResolvedCatalogItems(category, products, context, path);
  assertEdgeContract(
    !category || isCatalogName(category.data.name, CATALOG_MAX_DICTIONARY_NAME),
    path,
    'a published category name',
  );
  assertEdgeContract(
    ordered(products) && ordered(addons),
    path,
    'products and add-ons ordered by position and ID',
  );
  assertEdgeContract(
    product !== null || addons.every((entry) => entry.productRuleId === null),
    path,
    'applicable product rules',
  );
  assertEdgeContract(
    logisticsPolicies.every(
      (policy) => policy.data.purpose === 'client_charge',
    ),
    path,
    'active client meal policies',
  );
  for (const key of ['products', 'addons', 'logistics'] as const) {
    context[key].forEach((item, index) =>
      assertPublishedItem(item, `${path}.${key}[${index}]`),
    );
  }
}
