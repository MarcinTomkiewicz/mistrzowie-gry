import {
  CATALOG_ADDON_CLASSIFICATIONS, CATALOG_AVAILABILITIES, CATALOG_QUANTITY_SOURCES,
  type CatalogAddon, type CatalogItem, type CatalogProduct,
} from '../../types/commercial-catalog';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, readEdgeBoolean, readEdgeLiteral, readEdgeObject,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  catalogOptionalObject, readCatalogDescriptions, readCatalogId, readCatalogNull, readCatalogNullableId,
  readCatalogNullableCount, readCatalogPosition, readCatalogSettlementPartyIds, readCatalogSettlementPartyName, readCatalogText,
} from './catalog-fields';
import { readCatalogPrices } from './catalog-prices.contract';
import { catalogParameterFields, readResolvedCatalogParameters } from './catalog-service-parameters.contract';

const policyFields = {
  availability: createEdgeLiteralReader(CATALOG_AVAILABILITIES),
  defaultSelected: readEdgeBoolean,
  quantitySource: createEdgeLiteralReader(CATALOG_QUANTITY_SOURCES),
  includedLimit: readCatalogNullableCount,
};
const baseFields = {
  ...catalogParameterFields,
  descriptions: readCatalogDescriptions,
  prices: readCatalogPrices,
  settlementPartyIds: readCatalogSettlementPartyIds,
};
export const historicalOverrideFields = { ...baseFields, addonPolicy: catalogOptionalObject(policyFields) };
const editableFields = { name: readCatalogText, ...historicalOverrideFields };
const itemFields = { name: readCatalogText, ...baseFields, position: readCatalogPosition, archived: readEdgeBoolean };

export const readCatalogOverrides = catalogOptionalObject(editableFields);
export const catalogOverrideKeys = Object.keys(editableFields);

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

const addonFields = {
  id: readCatalogId,
  kind: createEdgeLiteralReader(['addon']),
  data: createStrictEdgeObjectReader({
    ...itemFields,
    addonPolicy: createStrictEdgeObjectReader(policyFields),
    classification: createEdgeLiteralReader(CATALOG_ADDON_CLASSIFICATIONS),
  }),
};
const readCatalogAddon = createStrictEdgeObjectReader({
  ...addonFields,
  categoryId: readCatalogNull,
}) satisfies (value: unknown, path: string) => CatalogAddon;

const readSettlementPartyReferences = createEdgeArrayReader(createStrictEdgeObjectReader({
  id: readCatalogId,
  name: readCatalogSettlementPartyName,
}));

function readResolvedSettlementParties(value: unknown, path: string) {
  const parties = readSettlementPartyReferences(value, path);
  assertEdgeContract(new Set(parties.map(({ id }) => id)).size === parties.length, path, 'unique settlement parties');
  return parties;
}

export const readCatalogResolvedProduct = createStrictEdgeObjectReader({
  ...productFields,
  settlementParties: readResolvedSettlementParties,
  resolvedParameters: readResolvedCatalogParameters,
});
export const readCatalogResolvedAddon = createStrictEdgeObjectReader({
  ...addonFields,
  categoryRuleId: readCatalogNullableId,
  productRuleId: readCatalogNullableId,
  settlementParties: readResolvedSettlementParties,
  resolvedParameters: readResolvedCatalogParameters,
});

export function readCatalogItem(value: unknown, path: string): CatalogItem {
  const kind = readEdgeLiteral(readEdgeObject(value, path)['kind'], `${path}.kind`, ['product', 'addon']);
  return kind === 'product' ? readCatalogProduct(value, path) : readCatalogAddon(value, path);
}
