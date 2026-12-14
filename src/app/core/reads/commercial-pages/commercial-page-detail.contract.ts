import type { CommercialPageAdminDetail, CommercialPageSaveResult } from '../../types/commercial-page-admin';
import type { CommercialPageKind } from '../../types/commercial-page';
import type { CommercialCatalogReference, CommercialPositionedItem } from '../../types/commercial-page-builder';
import type { CommercialPageEditorDocument } from '../../types/commercial-page-editor';
import { RpcError } from '../../types/rpc-error';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeNullableReader, readEdgeBoolean, readEdgeObject, readEdgeString,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { readCatalogId, readCatalogNull, readCatalogPositive } from '../commercial-catalog/catalog-fields';
import { readImpactIssues } from '../commercial-catalog/catalog-publication-issues';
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

function checkItems(items: CommercialPositionedItem[], path: string): Set<string> {
  const ids = new Set(items.map(item => item.id));
  assertEdgeContract(items.every(item => item.id.trim().length > 0) && ids.size === items.length &&
    new Set(items.map(item => item.position)).size === items.length,
    path, 'unique local IDs and positions');
  return ids;
}

function checkReference(ref: CommercialCatalogReference, path: string): void {
  assertEdgeContract(ref.id !== ref.catalogId, path, 'a local identity distinct from the catalog ID');
}

function checkSubset(ids: string[], allowed: Set<string>, path: string): void {
  assertEdgeContract(new Set(ids).size === ids.length && ids.every(id => allowed.has(id)), path, 'unique local references');
}

function checkDocument(doc: CommercialPageEditorDocument, kind: CommercialPageKind, path: string): void {
  assertEdgeContract((kind === 'offer') === (doc.categoryId !== null), path + '.categoryId', 'the page category');
  const roots = checkItems(doc.catalogReferences, path + '.catalogReferences');
  doc.catalogReferences.forEach(ref => checkReference(ref, path));
  checkItems(doc.sections, path + '.sections');
  for (const section of doc.sections) {
    checkItems(section.blocks, path + '.blocks');
    for (const block of section.blocks) {
      switch (block.type) {
        case 'rich_text':
          if ('productId' in block.content) checkSubset([block.content.productId], roots, path);
          break;
        case 'buttons':
          checkItems(block.buttons, path + '.buttons');
          break;
        case 'cards':
          checkItems(block.items, path + '.items');
          for (const item of block.items) if ('catalogId' in item) checkReference(item, path);
          break;
        case 'faq':
          checkItems(block.items, path + '.items');
          break;
        case 'table': {
          const columns = checkItems(block.columns, path + '.columns');
          checkItems(block.rows, path + '.rows');
          for (const row of block.rows) {
            checkSubset(row.cells.map(cell => cell.columnId), columns, path + '.cells');
            assertEdgeContract(row.cells.length === columns.size, path, 'one cell per column');
          }
          break;
        }
        case 'product_collection': {
          checkSubset(block.productIds, roots, path + '.productIds');
          const selected = new Set(block.productIds);
          const fieldIds = checkItems(block.fields, path + '.fields');
          for (const field of block.fields) {
            if (field.productIds) checkSubset(field.productIds, selected, path);
            checkSubset(field.labelOverrides.map(entry => entry.productId), selected, path);
          }
          if (block.presentation.type === 'comparison_table') {
            checkItems(block.presentation.sections, path + '.presentation.sections');
            for (const group of block.presentation.sections) {
              checkItems(group.rows, path + '.rows');
              for (const row of group.rows) checkSubset(row.fieldIds, fieldIds, path + '.fieldIds');
            }
          }
        }
      }
    }
  }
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
