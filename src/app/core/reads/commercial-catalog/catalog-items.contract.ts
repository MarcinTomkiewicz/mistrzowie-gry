import { allowsCatalogParameters, catalogQuantitySources, matchesIncludedVariant } from '../../domain/commercial-catalog/catalog-prices';
import {
  CATALOG_AGREEMENT_PERIODS, CATALOG_LOGISTICS_PURPOSES, CATALOG_VARIANT_PARAMETER_KEYS,
  CATALOG_ADDON_CLASSIFICATIONS, CATALOG_AVAILABILITIES, CATALOG_QUANTITY_SOURCES,
  type CatalogAddon, type CatalogArchivedOverrides, type CatalogItem, type CatalogProduct,
} from '../../types/commercial-catalog';
import type { EdgeReader } from '../../types/edge-contract';
import {
  assertEdgeContract, createEdgeLiteralReader, createEdgeNullableReader, readEdgeBoolean, readEdgeLiteral, readEdgeObject,
} from '../../utils/edge-contract';
import { exactKeys } from '../../utils/is-record';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  catalogOptionalObject, catalogUniqueArray, readCatalogDescriptions, readCatalogId, readCatalogNull, readCatalogNullableId,
  readCatalogNullableCount, readCatalogPosition, readCatalogPositive, readCatalogSettlementPartyIds, readCatalogSettlementPartyName, readCatalogText,
} from './catalog-fields';
import { readCatalogPrices, readResolvedCatalogPrices } from './catalog-prices.contract';
import { catalogParameterFields, readResolvedCatalogParameters } from './catalog-service-parameters.contract';

const policyFields = {
  availability: createEdgeLiteralReader(CATALOG_AVAILABILITIES),
  defaultSelected: readEdgeBoolean,
  quantitySource: createEdgeLiteralReader(CATALOG_QUANTITY_SOURCES),
  includedQuantity: createEdgeNullableReader(createStrictEdgeObjectReader({
    multiplier: readCatalogPositive,
    maxUnits: readCatalogNullableCount,
    priceVariantId: readCatalogNullableId,
    billingPeriod: createEdgeLiteralReader(CATALOG_AGREEMENT_PERIODS),
  })),
};
const baseFields = {
  ...catalogParameterFields,
  descriptions: readCatalogDescriptions,
  prices: readCatalogPrices,
  settlementPartyIds: readCatalogSettlementPartyIds,
};
export const readCatalogOverrides = catalogOptionalObject({
  name: readCatalogText, ...baseFields, addonPolicy: catalogOptionalObject(policyFields),
});

// Archived rules preserve the original name and policy values, including explicit nulls.
const policyKeys = Object.keys(policyFields);
export const readArchivedCatalogOverrides: EdgeReader<CatalogArchivedOverrides> = catalogOptionalObject({
  ...baseFields,
  name: (value: unknown) => value,
  addonPolicy: (value: unknown, path: string) => {
    const policy = readEdgeObject(value, path);
    assertEdgeContract(exactKeys(policy, [], policyKeys), path, 'only catalog policy keys');
    return policy;
  },
});

const itemFields = {
  ...baseFields,
  name: readCatalogText,
  position: readCatalogPosition,
  archived: readEdgeBoolean,
  variantParameterKeys: catalogUniqueArray(createEdgeLiteralReader(CATALOG_VARIANT_PARAMETER_KEYS), (key) => key),
};

const readCatalogProductData = createStrictEdgeObjectReader({
  ...itemFields,
  addonPolicy: readCatalogNull,
  classification: createEdgeLiteralReader(['product']),
});
const productFields = {
  id: readCatalogId,
  kind: createEdgeLiteralReader(['product']),
  categoryId: readCatalogId,
  data: readCatalogProductData,
};
const readCatalogProduct = createStrictEdgeObjectReader(productFields) satisfies (value: unknown, path: string) => CatalogProduct;

export const readCatalogPolicy = createStrictEdgeObjectReader(policyFields);

const readAddonData = createStrictEdgeObjectReader({
  ...itemFields,
  addonPolicy: readCatalogPolicy,
  classification: createEdgeLiteralReader(CATALOG_ADDON_CLASSIFICATIONS),
});

function readCatalogAddonData(value: unknown, path: string): CatalogAddon['data'] {
  const data = readAddonData(value, path);
  const { classification, addonPolicy, prices, variantParameterKeys, duration, participants, meetings, facilitators } = data;
  const { availability, defaultSelected, quantitySource, includedQuantity } = addonPolicy;
  assertEdgeContract((availability === 'included') === (includedQuantity !== null) &&
    (availability !== 'unavailable' || !defaultSelected) && (availability !== 'client_provided' || !prices.length) &&
    (classification !== 'standard' || availability !== 'paid') &&
    catalogQuantitySources(classification, availability).includes(quantitySource), path, 'a matching add-on policy');
  if (includedQuantity && !data.archived) {
    const { priceVariantId, billingPeriod } = includedQuantity;
    assertEdgeContract(matchesIncludedVariant(classification, prices, priceVariantId, billingPeriod), path, 'an eligible included variant');
  }
  if (classification === 'logistics') {
    assertEdgeContract(availability !== 'included' && variantParameterKeys.length === 0 && facilitators === null &&
      [duration, participants, meetings].every(({ mode }) => mode === 'not_applicable'), path, 'a logistics tariff');
  }
  return data;
}

const addonFields = {
  id: readCatalogId,
  kind: createEdgeLiteralReader(['addon']),
  data: readCatalogAddonData,
};
const readCatalogAddon = createStrictEdgeObjectReader({
  ...addonFields,
  categoryId: readCatalogNull,
}) satisfies (value: unknown, path: string) => CatalogAddon;

export const readSettlementPartyReferences = catalogUniqueArray(createStrictEdgeObjectReader({
  id: readCatalogId,
  name: readCatalogSettlementPartyName,
}), ({ id }) => id);

const resolvedFields = {
  resolvedPrices: readResolvedCatalogPrices,
  resolvedParameters: readResolvedCatalogParameters,
  settlementParties: readSettlementPartyReferences,
};
export const readCatalogResolvedProduct = createStrictEdgeObjectReader({
  ...productFields,
  ...resolvedFields,
  quantityOptions: catalogUniqueArray(createStrictEdgeObjectReader({
    priceVariantId: readCatalogNullableId,
    quantitySource: createEdgeLiteralReader(CATALOG_QUANTITY_SOURCES),
    integerOnly: readEdgeBoolean,
  }), ({ priceVariantId }) => priceVariantId),
});

const resolvedAddonFields = {
  ...addonFields,
  ...resolvedFields,
  categoryRuleId: readCatalogNullableId,
  productRuleId: readCatalogNullableId,
};
export const readCatalogResolvedAddon = createStrictEdgeObjectReader(resolvedAddonFields);
export const readCatalogResolvedLogistics = createStrictEdgeObjectReader({
  ...resolvedAddonFields,
  logisticsPurpose: createEdgeLiteralReader(CATALOG_LOGISTICS_PURPOSES),
});

export function readCatalogItem(value: unknown, path: string): CatalogItem {
  const kind = readEdgeLiteral(readEdgeObject(value, path)['kind'], `${path}.kind`, ['product', 'addon']);
  const item = kind === 'product' ? readCatalogProduct(value, path) : readCatalogAddon(value, path);
  assertEdgeContract(allowsCatalogParameters(item.data.variantParameterKeys, item.data.prices),
    path, 'permitted variant parameters');
  return item;
}
