import { CATALOG_STATES, CATALOG_TAX_MODES, type CatalogContext, type CatalogRule, type CatalogState } from '../../types/commercial-catalog';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, createEdgeNullableReader,
  readEdgeBoolean, readEdgeNullableTimestamp, readEdgeObject, readEdgeString,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { exactKeys } from '../../utils/is-record';
import {
  readCatalogId, readCatalogNullableId, readCatalogPosition, readCatalogRevision, readCatalogText,
} from './catalog-fields';
import {
  catalogOverrideKeys, readCatalogAddonData, readCatalogItem, readCatalogOverrides, readCatalogProduct,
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

const readRule = createStrictEdgeObjectReader({
  id: readCatalogId,
  categoryId: readCatalogNullableId,
  productId: readCatalogNullableId,
  addonId: readCatalogId,
  data: (value: unknown, path: string): CatalogRule['data'] => {
    const data = readEdgeObject(value, path);
    assertEdgeContract(exactKeys(data, ['archived', 'overrides']), path, 'catalog rule data');
    const archived = readEdgeBoolean(data['archived'], `${path}.archived`);
    const overrides = readEdgeObject(data['overrides'], `${path}.overrides`);
    assertEdgeContract(Object.keys(overrides).length > 0 && exactKeys(overrides, [], catalogOverrideKeys),
      `${path}.overrides`, 'non-empty catalog overrides');
    // Archived overrides have validated keys but can retain historical values.
    return archived
      ? { archived, overrides }
      : { archived, overrides: readCatalogOverrides(overrides, `${path}.overrides`) };
  },
});

const readDocumentShape = createStrictEdgeObjectReader({
  categories: createEdgeArrayReader(readCategory),
  items: createEdgeArrayReader(readCatalogItem),
  rules: createEdgeArrayReader(readRule),
});

function readDocument(value: unknown, path: string) {
  const document = readDocumentShape(value, path);
  const categories = new Set(document.categories.map(({ id }) => id));
  const items = new Map(document.items.map(({ id, kind }) => [id, kind]));
  const rules = new Set(document.rules.map(({ id }) => id));
  assertEdgeContract(categories.size === document.categories.length &&
    items.size === document.items.length && rules.size === document.rules.length,
  path, 'catalog collections with unique identities');
  assertEdgeContract(document.items.every((item) => item.kind === 'addon' || categories.has(item.categoryId)),
    `${path}.items`, 'products with existing categories');
  assertEdgeContract(document.rules.every(({ categoryId, productId, addonId }) =>
    items.get(addonId) === 'addon' &&
    (categoryId !== null
      ? productId === null && categories.has(categoryId)
      : productId !== null && items.get(productId) === 'product')),
  `${path}.rules`, 'rules with existing catalog identities');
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
  product: createEdgeNullableReader(readCatalogProduct),
  addons: createEdgeArrayReader(createStrictEdgeObjectReader({
    id: readCatalogId,
    kind: createEdgeLiteralReader(['addon']),
    data: readCatalogAddonData,
    categoryRuleId: readCatalogNullableId,
    productRuleId: readCatalogNullableId,
  })),
}) satisfies (value: unknown, path: string) => CatalogContext;
