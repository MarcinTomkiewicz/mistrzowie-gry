import { matchesIncludedVariant } from '../../domain/commercial-catalog/catalog-prices';
import { CATALOG_ADDON_CLASSIFICATIONS, CATALOG_MAX_PRICES } from '../../types/commercial-catalog';
import type { MaterializedReference } from '../../types/commercial-materialized';
import {
  assertEdgeContract, createEdgeLiteralReader, createEdgeNullableReader, readEdgeBoolean, readEdgeNullableString,
  readEdgeObject, readEdgeString,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  catalogUniqueArray, readCatalogId, readCatalogNullableCount, readCatalogNullableId, readCatalogPosition,
  readCatalogSettlementPartyIds, readCatalogText, readMaterializedDescriptions,
} from '../commercial-catalog/catalog-fields';
import { readCatalogPolicy, readSettlementPartyReferences } from '../commercial-catalog/catalog-items.contract';
import { mealPolicyFields } from '../commercial-catalog/catalog-policies.contract';
import { readMaterializedPrices, readNonReference } from '../commercial-catalog/catalog-prices.contract';
import { resolvedParameterFields } from '../commercial-catalog/catalog-service-parameters.contract';
import { readMaterializedTaxMode } from './commercial-page-list.contract';

const readIncluded = createStrictEdgeObjectReader({
  id: readCatalogId,
  name: readCatalogText,
  classification: createEdgeLiteralReader(CATALOG_ADDON_CLASSIFICATIONS.filter((kind) => kind !== 'logistics')),
  policy: readCatalogPolicy,
  priceVariant: createEdgeNullableReader(readNonReference),
  unitDurationMinutes: readCatalogNullableCount,
});

const readIncludedAddons = catalogUniqueArray((value, path) => {
  const addon = readIncluded(value, path);
  const { priceVariant, policy: { availability, includedQuantity } } = addon;
  assertEdgeContract(availability === 'included' && includedQuantity !== null &&
    matchesIncludedVariant(addon.classification, priceVariant ? [priceVariant] : [],
      includedQuantity.priceVariantId, includedQuantity.billingPeriod), path, 'the specified included variant');
  return addon;
}, ({ id }) => id);

const readMealPolicies = catalogUniqueArray(createStrictEdgeObjectReader({
  id: readCatalogId, ...mealPolicyFields,
}), ({ id }) => id);

const readData = createStrictEdgeObjectReader({
  ...resolvedParameterFields,
  name: readCatalogText,
  position: readCatalogPosition,
  archived: readEdgeBoolean,
  classification: createEdgeLiteralReader(['product', ...CATALOG_ADDON_CLASSIFICATIONS]),
  descriptions: readMaterializedDescriptions,
  prices: readMaterializedPrices,
  settlementPartyIds: readCatalogSettlementPartyIds,
  addonPolicy: createEdgeNullableReader(readCatalogPolicy),
  settlement: readEdgeNullableString,
});

export const referenceFields = {
  id: readEdgeString,
  catalogId: readCatalogId,
  position: readCatalogPosition,
  contextProductId: readCatalogNullableId,
  priceVariantId: readCatalogNullableId,
  descriptionId: readCatalogNullableId,
};

const readReference = createStrictEdgeObjectReader({
  ...referenceFields,
  categoryId: readCatalogNullableId,
  taxDisplayMode: readMaterializedTaxMode,
  kind: createEdgeLiteralReader(['product', 'addon']),
  data: readData,
  settlementParties: readSettlementPartyReferences,
  presentationName: readEdgeString,
  includedAddons: readIncludedAddons,
  categoryRuleId: readCatalogNullableId,
  productRuleId: readCatalogNullableId,
});

export function readMaterializedReference(value: unknown, path: string): MaterializedReference {
  const source = readEdgeObject(value, path);
  const { mealPolicies, ...fields } = source;
  const reference = readReference(fields, path);
  const { kind, data } = reference;
  assertEdgeContract((kind === 'product') === (data.classification === 'product') &&
    (kind === 'product') === (data.addonPolicy === null) && data.prices.length <= CATALOG_MAX_PRICES,
    path, 'materialized item data matching the reference kind');
  if (!Object.hasOwn(source, 'mealPolicies')) return reference;
  assertEdgeContract(data.classification === 'logistics', path, 'meal policies on a logistics tariff');
  return { ...reference, mealPolicies: readMealPolicies(mealPolicies, path + '.mealPolicies') };
}
