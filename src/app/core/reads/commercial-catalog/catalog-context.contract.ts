import { validMealTariffs } from '../../domain/commercial-catalog/catalog-logistics';
import { hasDuplicateActiveCatalogNames } from '../../domain/commercial-catalog/catalog-names';
import {
  allowsCatalogParameters,
  isCatalogTier,
} from '../../domain/commercial-catalog/catalog-prices';
import {
  CATALOG_LOGISTICS_PURPOSES,
  type CatalogCategory,
  type CatalogContext,
  type CatalogDocument,
  type CatalogItem,
  type CatalogResolvedAddon,
  type CatalogResolvedLogistics,
  type CatalogResolvedProduct,
} from '../../types/commercial-catalog';
import {
  assertEdgeContract,
  createEdgeNullableReader,
} from '../../utils/edge-contract';
import { catalogUniqueArray } from './catalog-fields';
import {
  readCatalogResolvedAddon,
  readCatalogResolvedLogistics,
  readCatalogResolvedProduct,
} from './catalog-items.contract';
import { readLogisticsPolicies } from './catalog-policies.contract';

export const resolvedCatalogFields = {
  product: createEdgeNullableReader(readCatalogResolvedProduct),
  addons: catalogUniqueArray(readCatalogResolvedAddon, ({ id }) => id),
  logistics: catalogUniqueArray(readCatalogResolvedLogistics, ({ id }) => id),
  logisticsPolicies: readLogisticsPolicies,
};

export function assertCatalogTariffs(
  logisticsPolicies: CatalogDocument['logisticsPolicies'],
  items: ReadonlyMap<string, CatalogItem | CatalogResolvedLogistics>,
  path: string,
): void {
  for (const purpose of CATALOG_LOGISTICS_PURPOSES) {
    const policies = logisticsPolicies.filter(
      ({ data }) => data.purpose === purpose,
    );
    assertEdgeContract(
      !hasDuplicateActiveCatalogNames(policies.map(({ data }) => data)),
      path,
      'unique policy names by purpose',
    );
  }
  assertEdgeContract(
    validMealTariffs(logisticsPolicies, items),
    path,
    'meal tariffs with one purpose and valid active variants',
  );
}

export function assertResolvedCatalogItems(
  category: CatalogCategory | null,
  products: readonly CatalogResolvedProduct[],
  {
    addons,
    logistics,
    logisticsPolicies,
  }: Pick<CatalogContext, 'addons' | 'logistics' | 'logisticsPolicies'>,
  path: string,
): void {
  const items = [...products, ...addons, ...logistics];
  assertEdgeContract(
    !category?.data.archived &&
      products.every((product) => product.categoryId === category?.id) &&
      new Set(items.map(({ id }) => id)).size === items.length,
    path,
    'distinct items in the active category',
  );
  for (const item of items) assertResolvedCatalogItem(item, path);
  assertEdgeContract(
    addons.every(({ data }) => data.classification !== 'logistics') &&
      logistics.every(
        ({ data, categoryRuleId, productRuleId }) =>
          data.classification === 'logistics' &&
          categoryRuleId === null &&
          productRuleId === null,
      ) &&
      logisticsPolicies.every(({ data }) => !data.archived),
    path,
    'separate add-ons and logistics without tariff rules',
  );
  assertCatalogTariffs(
    logisticsPolicies,
    new Map(logistics.map((tariff) => [tariff.id, tariff])),
    path,
  );
}

export function assertResolvedCatalogItem(
  item: CatalogResolvedProduct | CatalogResolvedAddon,
  path: string,
): void {
  const { data, resolvedPrices } = item;
  const ids = new Set(resolvedPrices.map(({ id }) => id));
  assertEdgeContract(
    !data.archived &&
      ids.size === data.prices.length &&
      data.prices.every(({ id }) => ids.has(id)) &&
      allowsCatalogParameters(data.variantParameterKeys, data.prices) &&
      allowsCatalogParameters(data.variantParameterKeys, resolvedPrices),
    path,
    'an active item with corresponding resolved variants',
  );
  if (item.kind !== 'product') return;
  const options = new Set(
    item.quantityOptions.map(({ priceVariantId }) => priceVariantId),
  );
  const selected = item.resolvedPrices.filter(
    ({ status, chargeMode }) =>
      status === 'active' && chargeMode === 'selected',
  );
  const tiered = item.resolvedPrices.some(({ chargeMode }) =>
    isCatalogTier(chargeMode),
  );
  assertEdgeContract(
    options.has(null) === tiered &&
      options.size === selected.length + Number(tiered) &&
      selected.every(({ id }) => options.has(id)),
    path,
    'quantity options for active selected prices or tiers',
  );
  assertEdgeContract(
    item.quantityOptions.every(
      ({ quantitySource, integerOnly }) =>
        integerOnly ===
        !['hours', 'facilitator_hours', 'kilometers'].includes(quantitySource),
    ),
    path,
    'quantity precision matching the source',
  );
}
