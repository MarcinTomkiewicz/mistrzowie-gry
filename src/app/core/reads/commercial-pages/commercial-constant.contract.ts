import {
  COMMERCIAL_CONSTANT_TOKEN_PATTERN,
  COMMERCIAL_CONSTANT_VALUE_TYPES,
  COMMERCIAL_NESTED_TOKEN_PATTERN,
  type CommercialConstantAdminItem,
  type CommercialConstantDeleteResult,
  type CommercialConstantSaveRpcPayload,
  type CommercialConstantsPublishResult,
  type CommercialConstantValue,
  type CommercialConstantValueType,
} from '../../types/commercial-constant-admin';
import type { EdgeReader } from '../../types/edge-contract';
import {
  assertEdgeContract,
  createEdgeLiteralReader,
  createEdgeNullableReader,
  readEdgeBoolean,
  readEdgeLiteral,
  readEdgeNonBlankString,
  readEdgeNonNegativeInteger,
  readEdgeObject,
  readEdgePositiveInteger,
  readEdgeString,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  catalogUniqueArray,
  readCatalogId,
  readCatalogNullableId,
} from '../commercial-catalog/catalog-fields';
import { readDocumentIds } from '../commercial-catalog/catalog-publication-issues';
import { readPageTimestamp } from './commercial-page-list.contract';

export function readConstantToken(value: unknown, path: string): string {
  const token = readEdgeString(value, path);
  assertEdgeContract(
    COMMERCIAL_CONSTANT_TOKEN_PATTERN.test(token),
    path,
    'a constant token',
  );
  return token;
}

export function readConstantText(value: unknown, path: string): string {
  const text = readEdgeString(value, path);
  assertEdgeContract(
    text.trim().length > 0 && !COMMERCIAL_NESTED_TOKEN_PATTERN.test(text),
    path,
    'non-blank text without nested tokens',
  );
  return text;
}

const readUsage = createStrictEdgeObjectReader({
  draftPageCount: readEdgeNonNegativeInteger,
  publishedPageCount: readEdgeNonNegativeInteger,
  draftSharedCount: readEdgeNonNegativeInteger,
  publishedSharedCount: readEdgeNonNegativeInteger,
  catalogDraftUsed: readEdgeBoolean,
  catalogPublishedUsed: readEdgeBoolean,
  used: readEdgeBoolean,
});

function constantReader<
  T extends CommercialConstantValueType,
  V extends CommercialConstantValue,
>(type: T, readValue: EdgeReader<V>) {
  return createStrictEdgeObjectReader({
    id: readCatalogId,
    token: readConstantToken,
    syntax: readEdgeString,
    label: readEdgeNonBlankString,
    valueType: createEdgeLiteralReader([type]),
    draftValue: readValue,
    publishedValue: createEdgeNullableReader(readValue),
    hasDraftChanges: readEdgeBoolean,
    isPublished: readEdgeBoolean,
    draftUpdatedAt: readPageTimestamp,
    draftUpdatedBy: readCatalogNullableId,
    publishedAt: createEdgeNullableReader(readPageTimestamp),
    publishedBy: readCatalogNullableId,
    usage: readUsage,
    canChangeIdentity: readEdgeBoolean,
    canDelete: readEdgeBoolean,
  });
}

const readers = {
  duration: constantReader('duration', readEdgePositiveInteger),
  integer: constantReader('integer', readEdgeNonNegativeInteger),
  text: constantReader('text', readConstantText),
};

function readConstant(
  value: unknown,
  path: string,
): CommercialConstantAdminItem {
  const source = readEdgeObject(value, path);
  const type = readEdgeLiteral(
    source['valueType'],
    `${path}.valueType`,
    COMMERCIAL_CONSTANT_VALUE_TYPES,
  );
  const item = readers[type](source, path);
  assertEdgeContract(
    item.syntax === `[${item.token}]`,
    `${path}.syntax`,
    'the bracketed token',
  );
  assertEdgeContract(
    item.isPublished === (item.publishedValue !== null),
    path,
    'a consistent publication state',
  );
  assertEdgeContract(
    item.canDelete === !item.usage.used &&
      item.canChangeIdentity === !item.usage.used,
    path,
    'permissions consistent with usage',
  );
  return item;
}

const readList = catalogUniqueArray(readConstant, ({ id }) => id);

export function readCommercialConstantList(
  value: unknown,
): CommercialConstantAdminItem[] {
  const items = readList(value, 'constants');
  assertEdgeContract(
    new Set(items.map((item) => item.token)).size === items.length,
    'constants',
    'unique tokens',
  );
  return items;
}

export function readSavedConstant(
  value: unknown,
  request: CommercialConstantSaveRpcPayload,
): CommercialConstantAdminItem {
  const item = readConstant(value, 'constant');
  assertEdgeContract(
    (request.p_constant_id === null || item.id === request.p_constant_id) &&
      item.token === request.p_payload.token &&
      item.valueType === request.p_payload.valueType,
    'constant',
    'the saved constant',
  );
  return item;
}

const readDeletion = createStrictEdgeObjectReader({
  deleted: createEdgeLiteralReader([true]),
  id: readCatalogId,
  token: readConstantToken,
});

export function readDeletedConstant(
  value: unknown,
  id: string,
): CommercialConstantDeleteResult {
  const result = readDeletion(value, 'deletion');
  assertEdgeContract(
    result.id === id,
    'deletion.id',
    'the requested constant ID',
  );
  return result;
}

const readConstantIds = catalogUniqueArray(readCatalogId, (id) => id);
const readPublication = createStrictEdgeObjectReader({
  changed: readEdgeBoolean,
  changedConstantIds: readConstantIds,
  affectedDocumentIds: readDocumentIds,
});

export function readSelectedConstantIds(value: unknown): string[] {
  const ids = readConstantIds(value, 'p_constant_ids');
  assertEdgeContract(ids.length > 0, 'p_constant_ids', 'a non-empty selection');
  return ids;
}

export function readPublishedConstants(
  value: unknown,
  selected: string[],
): CommercialConstantsPublishResult {
  const result = readPublication(value, 'publication');
  const { changed, changedConstantIds, affectedDocumentIds } = result;
  const selection = new Set(selected);
  assertEdgeContract(
    changed
      ? changedConstantIds.length > 0 &&
          changedConstantIds.every((id) => selection.has(id))
      : changedConstantIds.length === 0 && affectedDocumentIds.length === 0,
    'publication',
    'changes to selected constants or an empty result',
  );
  return result;
}
