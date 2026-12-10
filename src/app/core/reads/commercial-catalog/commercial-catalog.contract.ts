import { hasDuplicateActiveSettlementPartyNames } from '../../domain/commercial-catalog/catalog-settlement-parties';
import { CATALOG_STATES, CATALOG_TAX_MODES, type CatalogContext, type CatalogRule, type CatalogState } from '../../types/commercial-catalog';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, createEdgeNullableReader,
  readEdgeBoolean, readEdgeNullableTimestamp, readEdgeObject, readEdgeString,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { exactKeys } from '../../utils/is-record';
import {
  readCatalogDescriptions, readCatalogId, readCatalogNullableId, readCatalogPosition, readCatalogRevision,
  readCatalogSettlementPartyIds, readCatalogSettlementPartyName, readCatalogText,
} from './catalog-fields';
import {
  catalogOverrideKeys, readCatalogItem, readCatalogOverrides, readCatalogResolvedAddon, readCatalogResolvedProduct,
} from './catalog-items.contract';

const readCategory = createStrictEdgeObjectReader({
  id: readCatalogId,
  data: createStrictEdgeObjectReader({
    name: readCatalogText,
    position: readCatalogPosition,
    archived: readEdgeBoolean,
    taxDisplayMode: createEdgeLiteralReader(CATALOG_TAX_MODES),
  }),
});

const readSettlementParty = createStrictEdgeObjectReader({
  id: readCatalogId,
  data: createStrictEdgeObjectReader({
    name: readCatalogSettlementPartyName,
    position: readCatalogPosition,
    archived: readEdgeBoolean,
  }),
});

const readRule = createStrictEdgeObjectReader({
  id: readCatalogId,
  categoryId: readCatalogNullableId,
  productId: readCatalogNullableId,
  addonId: readCatalogId,
  data: (value: unknown, path: string): CatalogRule['data'] => {
    const data = readEdgeObject(value, path);
    assertEdgeContract(exactKeys(data, ['archived', 'overrides']), path, 'catalog rule data');
    const archived = readEdgeBoolean(data['archived'], `${path}.archived`);
    const overridesPath = `${path}.overrides`;
    const overrides = readEdgeObject(data['overrides'], overridesPath);
    assertEdgeContract(Object.keys(overrides).length > 0 && exactKeys(overrides, [], catalogOverrideKeys),
      overridesPath, 'non-empty catalog overrides');
    if (!archived) return { archived, overrides: readCatalogOverrides(overrides, overridesPath) };

    return {
      archived,
      overrides: {
        ...overrides,
        ...(Object.hasOwn(overrides, 'settlementPartyIds') ? {
          settlementPartyIds: readCatalogSettlementPartyIds(overrides['settlementPartyIds'], `${overridesPath}.settlementPartyIds`),
        } : {}),
        ...(Object.hasOwn(overrides, 'descriptions') ? {
          descriptions: readCatalogDescriptions(overrides['descriptions'], `${overridesPath}.descriptions`),
        } : {}),
      },
    };
  },
});

const readDocumentShape = createStrictEdgeObjectReader({
  categories: createEdgeArrayReader(readCategory),
  items: createEdgeArrayReader(readCatalogItem),
  rules: createEdgeArrayReader(readRule),
  settlementParties: createEdgeArrayReader(readSettlementParty),
});

function readDocument(value: unknown, path: string) {
  const document = readDocumentShape(value, path);
  const categories = new Set(document.categories.map(({ id }) => id));
  const items = new Map(document.items.map(({ id, kind }) => [id, kind]));
  const rules = new Set(document.rules.map(({ id }) => id));
  const parties = new Map(document.settlementParties.map(({ id, data }) => [id, data.archived]));
  assertEdgeContract(categories.size === document.categories.length &&
    items.size === document.items.length && rules.size === document.rules.length &&
    parties.size === document.settlementParties.length,
  path, 'catalog collections with unique identities');
  assertEdgeContract(!hasDuplicateActiveSettlementPartyNames(document.settlementParties),
    `${path}.settlementParties`, 'unique active settlement party names');
  assertEdgeContract(document.items.every((item) => item.kind === 'addon' || categories.has(item.categoryId)),
    `${path}.items`, 'products with existing categories');
  assertEdgeContract(document.rules.every(({ categoryId, productId, addonId }) =>
    items.get(addonId) === 'addon' &&
    (categoryId !== null
      ? productId === null && categories.has(categoryId)
      : productId !== null && items.get(productId) === 'product')),
  `${path}.rules`, 'rules with existing catalog identities');
  const validParties = (ids: string[], archived: boolean) =>
    ids.every((id) => archived ? parties.has(id) : parties.get(id) === false);
  assertEdgeContract(document.items.every(({ data }) => validParties(data.settlementPartyIds, data.archived)),
    `${path}.items`, 'items with existing settlement parties');
  assertEdgeContract(document.rules.every(({ data }) => validParties(data.overrides.settlementPartyIds ?? [], data.archived)),
    `${path}.rules`, 'rules with existing settlement parties');
  return document;
}
const readNullableRevision = createEdgeNullableReader(readCatalogRevision);

export const readCatalogState = createStrictEdgeObjectReader({
  draftRevision: readCatalogRevision,
  publishedRevision: readNullableRevision,
  previewedRevision: readNullableRevision,
  previewFingerprint: createEdgeNullableReader((value, path) => {
    const fingerprint = readEdgeString(value, path);
    assertEdgeContract(/^[0-9a-f]{32}$/.test(fingerprint), path, 'a catalog fingerprint');
    return fingerprint;
  }),
  publishedAt: readEdgeNullableTimestamp,
  draft: readDocument,
  published: createEdgeNullableReader(readDocument),
}) satisfies (value: unknown, path: string) => CatalogState;

export const readCatalogContext = createStrictEdgeObjectReader({
  revision: readCatalogRevision,
  state: createEdgeLiteralReader(CATALOG_STATES),
  category: readCategory,
  product: createEdgeNullableReader(readCatalogResolvedProduct),
  addons: createEdgeArrayReader(readCatalogResolvedAddon),
}) satisfies (value: unknown, path: string) => CatalogContext;
