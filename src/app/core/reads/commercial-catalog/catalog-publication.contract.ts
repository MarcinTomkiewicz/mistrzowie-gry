import type {
  CatalogImpactDocument, CatalogPublicationPage, CatalogPublicationPlan, CatalogPublicationResult,
} from '../../types/catalog-publication';
import {
  assertEdgeContract, createEdgeLiteralReader, createEdgeNullableReader, readEdgeBoolean, readEdgeObject, readEdgeString,
} from '../../utils/edge-contract';
import { equalJson } from '../../utils/equal-json';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { readMaterializedPage, readMaterializedShared } from '../commercial-pages/commercial-materialized.contract';
import { readEffectiveDate } from '../commercial-pages/commercial-page-list.contract';
import {
  catalogUniqueArray, readCatalogId, readCatalogPositive, readCatalogRevision, readNullableFingerprint,
} from './catalog-fields';
import { readDocumentIds, readImpactIssues } from './catalog-publication-issues';
import { readCatalogDocument, readCatalogState } from './commercial-catalog.contract';

const readSelection = catalogUniqueArray(createStrictEdgeObjectReader({
  documentId: readCatalogId, draftRevision: readCatalogPositive, effectiveFrom: readEffectiveDate,
}), ({ documentId }) => documentId);

const impactFields = {
  documentId: readCatalogId,
  sourceKey: readEdgeString,
  affected: readEdgeBoolean,
  issues: readImpactIssues,
  beforeFingerprint: readNullableFingerprint,
  afterFingerprint: readNullableFingerprint,
};
const readPageContent = createEdgeNullableReader(readMaterializedPage);
const readSharedContent = createEdgeNullableReader(readMaterializedShared);
const readPageImpact = createStrictEdgeObjectReader({
  ...impactFields,
  sourceKind: createEdgeLiteralReader(['page']), selected: readEdgeBoolean,
  before: readPageContent, after: readPageContent,
});
const readSharedImpact = createStrictEdgeObjectReader({
  ...impactFields,
  sourceKind: createEdgeLiteralReader(['shared']), selected: createEdgeLiteralReader([false]),
  before: readSharedContent, after: readSharedContent,
});

function readImpact(value: unknown, path: string): CatalogImpactDocument {
  const item = readEdgeObject(value, path)['sourceKind'] === 'page'
    ? readPageImpact(value, path) : readSharedImpact(value, path);
  const blocked = item.issues.length > 0;
  assertEdgeContract((item.before === null) === (item.beforeFingerprint === null) &&
    (item.before !== null || item.selected) && (item.after === null) === blocked &&
    (item.afterFingerprint === null) === blocked && (item.affected || (!item.selected && !blocked)),
    path, 'consistent publication content, fingerprints and issues');
  return item;
}

const publicationFields = {
  revision: readCatalogRevision,
  selection: readSelection,
};
const readPlan = createStrictEdgeObjectReader({
  ...publicationFields,
  canPublish: readEdgeBoolean,
  fingerprint: readNullableFingerprint,
  blockedDocumentIds: readDocumentIds,
  documents: catalogUniqueArray(readImpact, ({ documentId }) => documentId),
  draft: readCatalogDocument,
});

function ordered(ids: readonly string[]): boolean {
  return ids.every((id, index) => !index || ids[index - 1] < id);
}

function checkRequest(
  result: { revision: number; selection: CatalogPublicationPage[] }, revision: number, selection: CatalogPublicationPage[],
): void {
  assertEdgeContract(result.revision === revision && equalJson(result.selection, selection) &&
    ordered(result.selection.map(({ documentId }) => documentId)), 'publication', 'the requested revision and ordered selection');
}

export function readPublicationPlan(
  value: unknown, revision: number, selection: CatalogPublicationPage[],
): CatalogPublicationPlan {
  const plan = readPlan(value, 'preview');
  checkRequest(plan, revision, selection);
  const { documents, blockedDocumentIds, canPublish, fingerprint } = plan;
  const blocked = new Set(blockedDocumentIds);
  assertEdgeContract(ordered(documents.map(({ documentId }) => documentId)) &&
    equalJson(documents.filter((item) => item.selected).map((item) => item.documentId),
      plan.selection.map((item) => item.documentId)) &&
    documents.filter(({ issues }) => issues.length).length === blocked.size &&
    documents.every((item) => blocked.has(item.documentId) === !!item.issues.length) &&
    canPublish === !blocked.size && canPublish === (fingerprint !== null), 'preview', 'a consistent publication plan');
  return canPublish && fingerprint !== null
    ? { ...plan, canPublish, fingerprint }
    : { ...plan, canPublish: false, fingerprint: null };
}

const readResult = createStrictEdgeObjectReader({
  ...publicationFields,
  published: createEdgeLiteralReader([true]),
  affectedDocumentIds: readDocumentIds,
  catalog: readCatalogState,
});

export function readPublicationResult(
  value: unknown, revision: number, selection: CatalogPublicationPage[],
): CatalogPublicationResult {
  const result = readResult(value, 'publication');
  checkRequest(result, revision, selection);
  const { catalog, affectedDocumentIds } = result;
  assertEdgeContract(catalog.draftRevision === revision && catalog.publishedRevision === revision &&
    catalog.previewedRevision === null && catalog.previewFingerprint === null && catalog.publishedAt !== null &&
    equalJson(catalog.draft, catalog.published) && ordered(affectedDocumentIds) &&
    selection.every(({ documentId }) => affectedDocumentIds.includes(documentId)),
    'publication', 'the promoted catalog and affected documents');
  return result;
}
