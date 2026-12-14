import type { CommercialPageAdminDetail, CommercialPageSaveResult } from '../../types/commercial-page-admin';
import type { CommercialPageKind } from '../../types/commercial-page';
import type { CommercialPageEditorDocument } from '../../types/commercial-page-editor';
import { RpcError } from '../../types/rpc-error';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeNullableReader, readEdgeBoolean, readEdgeObject, readEdgeString,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { readCatalogId, readCatalogNull, readCatalogPositive } from '../commercial-catalog/catalog-fields';
import { readImpactIssues } from '../commercial-catalog/catalog-publication-issues';
import { checkPageLayout } from './commercial-layout-check';
import { pageDocumentFields } from './commercial-materialized.contract';
import { pageIdentityFields, pageRevisionFields } from './commercial-page-list.contract';
import { createSectionReader, readContent } from './materialized-layout.contract';
import { referenceFields } from './materialized-reference.contract';

function readLocalId(value: unknown, path: string): string {
  const id = readEdgeString(value, path);
  assertEdgeContract(id.trim().length > 0 && [...id].length <= 128, path, 'a local reference ID');
  return id;
}

const fields = { ...referenceFields, id: readLocalId };
const readRoot = createStrictEdgeObjectReader({ ...fields, descriptionId: readCatalogNull });
const readCard = createStrictEdgeObjectReader(fields);
const readLinked = createStrictEdgeObjectReader({ productId: readLocalId, descriptionId: readCatalogId });

const readDocument = createStrictEdgeObjectReader({
  ...pageDocumentFields,
  catalogReferences: createEdgeArrayReader(readRoot),
  sections: createSectionReader(readCard, (value, path) => Object.hasOwn(readEdgeObject(value, path), 'productId')
    ? readLinked(value, path) : readContent(value, path)),
});

function checkDocument(doc: CommercialPageEditorDocument, kind: CommercialPageKind, path: string): void {
  assertEdgeContract((kind === 'offer') === (doc.categoryId !== null), path + '.categoryId', 'the page category');
  checkPageLayout(doc, path);
}

const readDetail = createStrictEdgeObjectReader({
  page: createStrictEdgeObjectReader(pageIdentityFields),
  draft: readDocument,
  published: createEdgeNullableReader(readDocument),
  ...pageRevisionFields,
});

export function readCommercialPageDetail(
  value: unknown, id: string, locale: string, savedRevision?: number,
): CommercialPageAdminDetail {
  const detail = readDetail(value, 'detail');
  assertEdgeContract(detail.page.id === id && detail.page.locale === locale, 'detail.page', 'the requested page');
  assertEdgeContract(savedRevision === undefined || detail.draftRevision >= savedRevision,
    'detail.draftRevision', 'the saved revision or later');
  checkDocument(detail.draft, detail.page.kind, 'draft');
  if (detail.published) checkDocument(detail.published, detail.page.kind, 'published');
  return detail;
}

const readSave = createStrictEdgeObjectReader({ changed: readEdgeBoolean, draftRevision: readCatalogPositive });

export function readCommercialPageSave(value: unknown, expected: number): CommercialPageSaveResult {
  const result = readSave(value, 'save');
  assertEdgeContract(result.draftRevision === (result.changed ? expected + 1 : expected),
    'save.draftRevision', 'the CAS revision');
  return result;
}

export function readCommercialPageSaveIssues(error: unknown) {
  if (!(error instanceof RpcError) || error.code !== '22023' || !error.details) return [];
  const detail: unknown = JSON.parse(error.details);
  return readImpactIssues(detail, 'detail');
}
