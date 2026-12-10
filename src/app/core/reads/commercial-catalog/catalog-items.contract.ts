import {
  CATALOG_ADDON_CLASSIFICATIONS, CATALOG_AVAILABILITIES, CATALOG_QUANTITY_SOURCES,
  type CatalogAddon, type CatalogItem, type CatalogProduct,
} from '../../types/commercial-catalog';
import type {
  CommercialCooperationLength, CommercialEditorDuration, CommercialEditorParticipants,
  CommercialFrequency, CommercialSessionCount,
} from '../../types/commercial-product';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, readEdgeBoolean, readEdgeLiteral, readEdgeObject,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  catalogOptionalObject, readCatalogDescriptions, readCatalogId, readCatalogNull, readCatalogNullableId,
  readCatalogNullableCount, readCatalogPosition, readCatalogSettlementPartyIds, readCatalogSettlementPartyName, readCatalogText,
} from './catalog-fields';
import { readCatalogPrices } from './catalog-prices.contract';

const readDurationFields = createStrictEdgeObjectReader({
  mode: createEdgeLiteralReader(['standard', 'custom', 'not_applicable']),
  minutes: readCatalogNullableCount,
});
const readParticipantFields = createStrictEdgeObjectReader({
  mode: createEdgeLiteralReader(['standard', 'custom', 'not_applicable']),
  min: readCatalogNullableCount,
  max: readCatalogNullableCount,
  perFacilitatorMax: readCatalogNullableCount,
});
const readSessionFields = createStrictEdgeObjectReader({
  mode: createEdgeLiteralReader(['total', 'per_month', 'not_applicable']),
  count: readCatalogNullableCount,
});
const readFrequencyFields = createStrictEdgeObjectReader({
  mode: createEdgeLiteralReader(['weekly', 'monthly', 'one_time', 'not_applicable']),
  count: readCatalogNullableCount,
});
const readCooperationFields = createStrictEdgeObjectReader({
  mode: createEdgeLiteralReader(['exact', 'minimum', 'one_time', 'not_applicable']),
  semesters: readCatalogNullableCount,
});

function readDuration(value: unknown, path: string): CommercialEditorDuration {
  const { mode, minutes } = readDurationFields(value, path);
  if (mode === 'custom') {
    assertEdgeContract(minutes !== null, path, 'a duration with minutes');
    return { mode, minutes };
  }
  assertEdgeContract(minutes === null, path, 'a duration without minutes');
  return mode === 'standard' ? { mode: 'standard', minutes } : { mode: 'not_applicable', minutes };
}

function readParticipants(value: unknown, path: string): CommercialEditorParticipants {
  const { mode, min, max, perFacilitatorMax } = readParticipantFields(value, path);
  if (mode === 'custom') return { mode, min, max, perFacilitatorMax };
  assertEdgeContract(min === null && max === null && perFacilitatorMax === null, path, 'participants without custom limits');
  const limits = { min, max, perFacilitatorMax };
  return mode === 'standard' ? { mode: 'standard', ...limits } : { mode: 'not_applicable', ...limits };
}

function readSessions(value: unknown, path: string): CommercialSessionCount {
  const { mode, count } = readSessionFields(value, path);
  if (mode === 'not_applicable') {
    assertEdgeContract(count === null, path, 'sessions without a count');
    return { mode, count };
  }
  assertEdgeContract(count !== null, path, 'sessions with a count');
  return mode === 'total' ? { mode: 'total', count } : { mode: 'per_month', count };
}

function readFrequency(value: unknown, path: string): CommercialFrequency {
  const { mode, count } = readFrequencyFields(value, path);
  if (mode === 'weekly' || mode === 'monthly') {
    assertEdgeContract(count !== null, path, 'a frequency with a count');
    return { mode, count };
  }
  assertEdgeContract(count === null, path, 'a frequency without a count');
  return { mode, count };
}

function readCooperationLength(value: unknown, path: string): CommercialCooperationLength {
  const { mode, semesters } = readCooperationFields(value, path);
  if (mode === 'exact' || mode === 'minimum') {
    assertEdgeContract(semesters !== null, path, 'a cooperation length with a semester count');
    return { mode, semesters };
  }
  assertEdgeContract(semesters === null, path, 'a cooperation length without a semester count');
  return { mode, semesters };
}

const policyFields = {
  availability: createEdgeLiteralReader(CATALOG_AVAILABILITIES),
  defaultSelected: readEdgeBoolean,
  quantitySource: createEdgeLiteralReader(CATALOG_QUANTITY_SOURCES),
  includedLimit: readCatalogNullableCount,
};
const editableFields = {
  name: readCatalogText,
  descriptions: readCatalogDescriptions,
  prices: readCatalogPrices,
  duration: readDuration,
  participants: readParticipants,
  sessions: readSessions,
  frequency: readFrequency,
  cooperationLength: readCooperationLength,
  meetingCountMin: readCatalogNullableCount,
  meetingCountMax: readCatalogNullableCount,
  facilitatorCount: readCatalogNullableCount,
  tableCount: readCatalogNullableCount,
  settlementPartyIds: readCatalogSettlementPartyIds,
};
const itemFields = { ...editableFields, position: readCatalogPosition, archived: readEdgeBoolean };

export const readCatalogOverrides = catalogOptionalObject({
  ...editableFields,
  addonPolicy: catalogOptionalObject(policyFields),
});
export const catalogOverrideKeys = [...Object.keys(editableFields), 'addonPolicy'];

const readCatalogProductData = createStrictEdgeObjectReader({
  ...itemFields,
  addonPolicy: readCatalogNull,
  classification: createEdgeLiteralReader(['product']),
});
const productFields = {
  id: readCatalogId,
  kind: createEdgeLiteralReader(['product']),
  categoryId: readCatalogId,
  data: (value: unknown, path: string) => {
    const data = readCatalogProductData(value, path);
    assertEdgeContract(data.prices.every(({ chargeMode }) => chargeMode !== 'base_quantity'),
      `${path}.prices`, 'product price entries');
    return data;
  },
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
});
export const readCatalogResolvedAddon = createStrictEdgeObjectReader({
  ...addonFields,
  categoryRuleId: readCatalogNullableId,
  productRuleId: readCatalogNullableId,
  settlementParties: readResolvedSettlementParties,
});

export function readCatalogItem(value: unknown, path: string): CatalogItem {
  const kind = readEdgeLiteral(readEdgeObject(value, path)['kind'], `${path}.kind`, ['product', 'addon']);
  return kind === 'product' ? readCatalogProduct(value, path) : readCatalogAddon(value, path);
}
