import type { MaterializedPageContent, MaterializedSharedContent, SharedItemValue } from '../../types/commercial-materialized';
import type { EdgeReader } from '../../types/edge-contract';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, readEdgeInteger, readEdgeNullableString,
  readEdgeObject, readEdgeString,
} from '../../utils/edge-contract';
import { isRecord } from '../../utils/is-record';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { catalogUniqueArray, readCatalogNull, readCatalogNullableId, readCatalogPositive } from '../commercial-catalog/catalog-fields';
import { readMaterializedTaxMode } from './commercial-page-list.contract';
import { positionedFields, readMaterializedSections } from './materialized-layout.contract';
import { readMaterializedReference } from './materialized-reference.contract';

const readTextConstant = createStrictEdgeObjectReader({
  token: readEdgeString, valueType: createEdgeLiteralReader(['text']), value: readEdgeString,
});
const readNumberConstant = createStrictEdgeObjectReader({
  token: readEdgeString, valueType: createEdgeLiteralReader(['integer', 'duration']), value: readEdgeInteger,
});
const readConstants = catalogUniqueArray((value, path) => readEdgeObject(value, path)['valueType'] === 'text'
  ? readTextConstant(value, path) : readNumberConstant(value, path), ({ token }) => token);

export const pageSeoFields = {
  title: readEdgeNullableString, description: readEdgeNullableString, ogTitle: readEdgeNullableString,
  ogDescription: readEdgeNullableString,
};

export const pageDocumentFields = {
  seo: createStrictEdgeObjectReader(pageSeoFields),
  lead: readEdgeNullableString,
  slug: readEdgeString,
  heading: readEdgeNullableString,
  menuLabel: readEdgeNullableString,
  categoryId: readCatalogNullableId,
};

export const materializedLayoutFields = {
  sections: readMaterializedSections,
  products: catalogUniqueArray((value, path) => {
    const item = readMaterializedReference(value, path);
    assertEdgeContract(item.descriptionId === null, path, 'a root reference without a description selection');
    return item;
  }, ({ id }) => id),
  constants: readConstants,
};

export const readMaterializedPage = createStrictEdgeObjectReader({
  ...pageDocumentFields,
  ...materializedLayoutFields,
  taxDisplayMode: readMaterializedTaxMode,
}) satisfies EdgeReader<MaterializedPageContent>;

function isSharedValue(value: unknown): value is SharedItemValue {
  if (Array.isArray(value)) return value.every(isSharedValue);
  if (isRecord(value)) return Object.values(value).every(isSharedValue);
  return value === null || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value);
}

function readSharedValue(value: unknown, path: string): SharedItemValue {
  assertEdgeContract(isSharedValue(value), path, 'a JSON value');
  return value;
}

const readPlainItem = createStrictEdgeObjectReader({
  ...positionedFields, title: readEdgeString, body: readEdgeNullableString,
  capacity: readSharedValue, schedule: readSharedValue,
});
const sharedFields = {
  heading: readEdgeString,
  lead: readEdgeNullableString,
  items: createEdgeArrayReader((value, path) => Object.hasOwn(readEdgeObject(value, path), 'catalogId')
    ? readMaterializedReference(value, path) : readPlainItem(value, path)),
  categoryId: readCatalogNull,
  constants: readConstants,
  taxDisplayMode: createEdgeLiteralReader(['audience_dependent']),
};
const readShared = createStrictEdgeObjectReader(sharedFields);
const readSharedWithDuration = createStrictEdgeObjectReader({
  ...sharedFields, standardSessionDurationMinutes: readCatalogPositive,
});

export function readMaterializedShared(value: unknown, path: string): MaterializedSharedContent {
  return Object.hasOwn(readEdgeObject(value, path), 'standardSessionDurationMinutes')
    ? readSharedWithDuration(value, path) : readShared(value, path);
}
