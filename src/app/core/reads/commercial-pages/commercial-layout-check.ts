import type { MaterializedReference } from '../../types/commercial-materialized';
import type { CommercialPageDocument } from '../../types/commercial-page';
import type { CommercialCatalogReference, CommercialPositionedItem } from '../../types/commercial-page-builder';
import type { CommercialPageEditorDocument } from '../../types/commercial-page-editor';
import { compareByPosition } from '../../utils/compare-by-position';
import { assertEdgeContract } from '../../utils/edge-contract';

function checkDescription(item: MaterializedReference, id: string | null, path: string): void {
  assertEdgeContract(id === null || item.data.descriptions.some(desc => desc.id === id && !desc.archived),
    path, 'the selected materialized description');
}

function checkPositioned(items: CommercialPositionedItem[], path: string): Set<string> {
  const ids = new Set(items.map(item => item.id));
  assertEdgeContract(items.every(item => item.id.trim().length > 0) && ids.size === items.length &&
    new Set(items.map(item => item.position)).size === items.length,
    path, 'unique local IDs and positions');
  return ids;
}

function checkReference(ref: CommercialCatalogReference, path: string): void {
  assertEdgeContract(ref.id !== ref.catalogId && [...ref.id].length <= 128, path, 'a local identity distinct from the catalog ID');
}

function checkSubset(ids: string[], allowed: Set<string>, path: string): void {
  assertEdgeContract(new Set(ids).size === ids.length && ids.every(id => allowed.has(id)), path, 'unique local references');
}

export function checkPageLayout(doc: CommercialPageEditorDocument | CommercialPageDocument, path: string): void {
  const materialized = 'products' in doc;
  const references = materialized ? doc.products : doc.catalogReferences;
  const checkItems = (items: CommercialPositionedItem[], location: string) => {
    const ids = checkPositioned(items, location);
    if (materialized) items.sort(compareByPosition);
    return ids;
  };
  const roots = checkItems(references, path + (materialized ? '.products' : '.catalogReferences'));
  references.forEach(ref => checkReference(ref, path));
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
          for (const item of block.items) {
            if (!('catalogId' in item)) continue;
            checkReference(item, path);
            if ('data' in item) checkDescription(item, item.descriptionId, path + '.items');
          }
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
            checkSubset(field.labelOverrides.map(entry => entry.productId), selected, path + '.labelOverrides');
            if (materialized) {
              for (const link of field.descriptionRefs) {
                const product = doc.products.find(item => item.id === link.productId);
                assertEdgeContract(product !== undefined, path + '.descriptionRefs', 'a local product');
                checkDescription(product, link.descriptionId, path + '.descriptionRefs');
              }
            }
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
