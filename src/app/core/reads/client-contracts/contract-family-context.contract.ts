import {
  contractFamilyMode,
  matchesFamilySelection,
} from '../../domain/client-contracts/contract-families';
import {
  CONTRACT_CATEGORY_STATUSES,
  CONTRACT_PRODUCT_STATUSES,
  type ContractFamilyContext,
  type ContractFamilyContexts,
  type ContractFamilyContextWrite,
  type SavedContractFamilyContext,
} from '../../types/contract-family-context';
import { isValidIsoDate } from '../../utils/date';
import {
  assertEdgeContract,
  createEdgeArrayReader,
  createEdgeLiteralReader,
  createEdgeNullableReader,
  readEdgeBoolean,
  readEdgeNullableTimestamp,
  readEdgeUuid,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  readCatalogId,
  readCatalogNullableId,
} from '../commercial-catalog/catalog-fields';
import { readContractRevision } from './admin-contract-templates.contract';

const catalogRevision = createEdgeNullableReader(readContractRevision);
const readContextShape = createStrictEdgeObjectReader({
  familyId: readEdgeUuid,
  revision: readContractRevision,
  categoryId: readCatalogNullableId,
  allowCategoryOnly: readEdgeBoolean,
  categoryStatus: createEdgeLiteralReader(CONTRACT_CATEGORY_STATUSES),
  products: createEdgeArrayReader(
    createStrictEdgeObjectReader({
      productId: readCatalogId,
      status: createEdgeLiteralReader(CONTRACT_PRODUCT_STATUSES),
    }),
  ),
  updatedAt: readEdgeNullableTimestamp,
});

export function readFamilyContext(
  value: unknown,
  path: string,
): ContractFamilyContext {
  const context = readContextShape(value, path);
  const {
    categoryId,
    allowCategoryOnly,
    categoryStatus,
    products,
    revision,
    updatedAt,
  } = context;
  const mode = contractFamilyMode(
    categoryId,
    allowCategoryOnly,
    products.length,
  );
  assertEdgeContract(
    mode !== null && (mode === 'unlinked') === (categoryStatus === 'unlinked'),
    path,
    'a consistent family mapping',
  );
  assertEdgeContract(
    revision === 0
      ? mode === 'unlinked' && updatedAt === null
      : updatedAt !== null &&
          isValidIsoDate(updatedAt.slice(0, 10)) &&
          updatedAt[10] === 'T',
    path,
    'an untouched family or a timestamped revision',
  );
  assertEdgeContract(
    products.every(
      ({ productId, status }, index) =>
        (index === 0 || products[index - 1].productId < productId) &&
        (categoryStatus === 'available'
          ? status !== 'category_unavailable'
          : status !== 'available'),
    ),
    path,
    'unique UUID-ordered products with consistent availability',
  );
  return context;
}

const readList = createStrictEdgeObjectReader({
  catalogRevision,
  contexts: createEdgeArrayReader(readFamilyContext),
});
const readSave = createStrictEdgeObjectReader({
  catalogRevision,
  context: readFamilyContext,
});

export function readFamilyContexts(
  value: unknown,
  path: string,
): ContractFamilyContexts {
  const result = readList(value, path);
  const ids = new Set(
    result.contexts.map(({ familyId }) => familyId.toLowerCase()),
  );
  assertEdgeContract(
    ids.size === result.contexts.length,
    path,
    'one context per family',
  );
  return result;
}

export function savedFamilyContextReader(request: ContractFamilyContextWrite) {
  return (value: unknown, path: string): SavedContractFamilyContext => {
    const result = readSave(value, path);
    const { context } = result;
    assertEdgeContract(
      result.catalogRevision === request.expected_catalog_revision &&
        context.familyId === request.family_id &&
        context.revision === request.expected_revision + 1 &&
        matchesFamilySelection(context, {
          categoryId: request.category_id,
          allowCategoryOnly: request.allow_category_only,
          productIds: request.product_ids,
        }) &&
        context.categoryStatus ===
          (request.category_id === null ? 'unlinked' : 'available') &&
        context.products.every(({ status }) => status === 'available'),
      path,
      'the complete requested mapping at the next revision of the same family and publication',
    );
    return result;
  };
}
