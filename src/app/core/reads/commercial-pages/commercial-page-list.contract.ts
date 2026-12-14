import { CATALOG_TAX_MODES } from '../../types/commercial-catalog';
import type { CommercialPageAdminListItem } from '../../types/commercial-page-admin';
import type { EdgeReader } from '../../types/edge-contract';
import { isValidIsoDate } from '../../utils/date';
import {
  assertEdgeContract, createEdgeLiteralReader, createEdgeNullableReader, readEdgeBoolean, readEdgeNullableString,
  readEdgeString, readEdgeTimestamp,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  catalogUniqueArray, readCatalogId, readCatalogNullableCount, readCatalogNullableId, readCatalogPositive,
  readNullableFingerprint,
} from '../commercial-catalog/catalog-fields';

export const readMaterializedTaxMode = createEdgeLiteralReader([...CATALOG_TAX_MODES, 'audience_dependent']);

export function readEffectiveDate(value: unknown, path: string): string {
  assertEdgeContract(isValidIsoDate(value), path, 'a calendar date in YYYY-MM-DD format');
  return value;
}

export function readPageTimestamp(value: unknown, path: string): string {
  const timestamp = readEdgeTimestamp(value, path);
  assertEdgeContract(isValidIsoDate(timestamp.slice(0, 10)) && timestamp[10] === 'T', path, 'an ISO timestamp');
  return timestamp;
}

export const pageIdentityFields = {
  id: readCatalogId,
  documentId: readCatalogId,
  key: readEdgeString,
  slug: readEdgeString,
  publishedSlug: readEdgeNullableString,
  locale: readEdgeString,
  kind: createEdgeLiteralReader(['offer', 'information']),
  navigationLabel: readEdgeString,
  categoryId: readCatalogNullableId,
  taxDisplayMode: createEdgeNullableReader(readMaterializedTaxMode),
};

export const pageRevisionFields = {
  draftRevision: readCatalogPositive,
  previewedRevision: readCatalogNullableCount,
  previewedDependencyFingerprint: readNullableFingerprint,
  previewedAt: createEdgeNullableReader(readPageTimestamp),
  previewedBy: readCatalogNullableId,
  hasDraftChanges: readEdgeBoolean,
  draftUpdatedAt: readPageTimestamp,
  draftUpdatedBy: readCatalogNullableId,
  publishedAt: createEdgeNullableReader(readPageTimestamp),
  publishedBy: readCatalogNullableId,
  effectiveFrom: createEdgeNullableReader(readEffectiveDate),
};

const readPage = createStrictEdgeObjectReader({
  ...pageIdentityFields,
  ...pageRevisionFields,
  heading: readEdgeNullableString,
}) satisfies EdgeReader<CommercialPageAdminListItem>;

export const readCommercialPageList = catalogUniqueArray(readPage, ({ documentId }) => documentId);
