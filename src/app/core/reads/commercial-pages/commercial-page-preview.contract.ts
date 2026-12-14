import { CATALOG_STATES, type CatalogVersion } from '../../types/commercial-catalog';
import type { CommercialPageDocument } from '../../types/commercial-page';
import type {
  CommercialPageApproval, CommercialPagePublishResult, CommercialPageRevisionRequest, CommercialPageUnsavedPreview,
} from '../../types/commercial-page-admin';
import {
  assertEdgeContract, createEdgeLiteralReader, createEdgeNullableReader, readEdgeBoolean,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { readCatalogPositive, readFingerprint, readNullableFingerprint } from '../commercial-catalog/catalog-fields';
import { readPageIssues } from '../commercial-catalog/catalog-publication-issues';
import { checkPublishedDocument, readCommercialPageDocument } from './commercial-page-document.contract';

const dependencyState = createEdgeLiteralReader(CATALOG_STATES);
const readSaved = createStrictEdgeObjectReader({
  document: readCommercialPageDocument, draftRevision: readCatalogPositive, dependencyState, fingerprint: readFingerprint,
});
const evaluated = { issues: readPageIssues, document: createEdgeNullableReader(readCommercialPageDocument) };
const readUnsaved = createStrictEdgeObjectReader({ ...evaluated, dependencyState, fingerprint: readNullableFingerprint });
const readPublication = createStrictEdgeObjectReader({ ...evaluated, published: readEdgeBoolean });

type PageRequest = Pick<CommercialPageRevisionRequest, 'pageId' | 'locale'>;

function checkPage({ page }: CommercialPageDocument, request: PageRequest): void {
  assertEdgeContract(page.id === request.pageId && page.locale === request.locale &&
    !page.resolvedFromAlias && page.requestedSlug === page.slug, 'document.page', 'the requested page');
}

export function readSavedPreview(value: unknown, request: CommercialPageRevisionRequest, state: CatalogVersion) {
  const result = readSaved(value, 'preview');
  assertEdgeContract(result.draftRevision === request.draftRevision && result.dependencyState === state,
    'preview', 'the requested revision and dependencies');
  checkPage(result.document, request);
  return result;
}

export function readUnsavedPreview(
  value: unknown, request: PageRequest, state: CatalogVersion,
): CommercialPageUnsavedPreview {
  const { document, fingerprint, dependencyState, issues } = readUnsaved(value, 'preview');
  assertEdgeContract(dependencyState === state, 'preview.dependencyState', 'the requested dependencies');
  if (issues.length) {
    assertEdgeContract(document === null && fingerprint === null, 'preview', 'no materialization for invalid input');
    return { document, fingerprint, dependencyState, issues };
  }
  assertEdgeContract(document !== null && fingerprint !== null, 'preview', 'a materialization with fingerprint');
  checkPage(document, request);
  return { document, fingerprint, dependencyState, issues: [] };
}

export function readPagePublication(value: unknown, approval: CommercialPageApproval): CommercialPagePublishResult {
  const { published, document, issues } = readPublication(value, 'publication');
  if (!published) {
    assertEdgeContract(document === null && issues.length > 0, 'publication', 'blocking issues without a document');
    return { published, document, issues };
  }
  assertEdgeContract(document !== null && !issues.length && document.page.effectiveFrom === approval.effectiveFrom,
    'publication', 'a published document for the confirmed date');
  checkPage(document, approval);
  checkPublishedDocument(document);
  return { published, document, issues: [] };
}
