import { CONTRACT_PDF_SHA256 } from '../../configs/client-contracts.config';
import { COMMERCIAL_CONSTANT_VALUE_TYPES } from '../../types/commercial-constant-admin';
import type {
  ContractCatalogConstant,
  ContractCatalogContext,
  ContractCatalogContextRequest,
} from '../../types/contract-catalog-context';
import { CONTRACT_TEMPLATE_STATUSES } from '../../types/contract-template';
import {
  assertEdgeContract,
  createEdgeLiteralReader,
  createEdgeNullableReader,
  readEdgeBoolean,
  readEdgeLiteral,
  readEdgeNonNegativeInteger,
  readEdgeObject,
  readEdgePositiveInteger,
  readEdgeString,
  readEdgeUuid,
} from '../../utils/edge-contract';
import { equalJson } from '../../utils/equal-json';
import { exactKeys } from '../../utils/is-record';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { resolvedCatalogFields } from '../commercial-catalog/catalog-context.contract';
import {
  catalogUniqueArray,
  readCatalogNullableId,
  readFingerprint,
} from '../commercial-catalog/catalog-fields';
import { readCatalogResolvedProduct } from '../commercial-catalog/catalog-items.contract';
import { readCatalogCategory } from '../commercial-catalog/commercial-catalog.contract';
import {
  readConstantText,
  readConstantToken,
} from '../commercial-pages/commercial-constant.contract';
import { readContractRevision } from './admin-contract-templates.contract';
import { assertContractCatalogItems } from './contract-catalog-items.contract';
import { readFamilyContext } from './contract-family-context.contract';

function readPublishedConstant(
  value: unknown,
  path: string,
): ContractCatalogConstant {
  const entry = readEdgeObject(value, path);
  assertEdgeContract(
    exactKeys(entry, ['token', 'valueType', 'value']),
    path,
    'a published catalog constant',
  );
  const token = readConstantToken(entry['token'], `${path}.token`);
  const valueType = readEdgeLiteral(
    entry['valueType'],
    `${path}.valueType`,
    COMMERCIAL_CONSTANT_VALUE_TYPES,
  );
  const raw = entry['value'];
  const field = `${path}.value`;
  switch (valueType) {
    case 'text':
      return {
        token,
        valueType,
        value: raw === null ? null : readConstantText(raw, field),
      };
    case 'duration':
      return {
        token,
        valueType,
        value: raw === null ? null : readEdgePositiveInteger(raw, field),
      };
    case 'integer':
      return {
        token,
        valueType,
        value: raw === null ? null : readEdgeNonNegativeInteger(raw, field),
      };
  }
}

export const contractCatalogIdentityFields = {
  templateId: readEdgeUuid,
  templateRevision: readContractRevision,
  templateSha256: (value: unknown, path: string) => {
    const digest = readEdgeString(value, path);
    assertEdgeContract(
      CONTRACT_PDF_SHA256.test(digest.toLowerCase()),
      path,
      'a SHA-256 digest',
    );
    return digest;
  },
  familyId: readEdgeUuid,
  productId: readCatalogNullableId,
  catalogFingerprint: readFingerprint,
  constantsFingerprint: readFingerprint,
  dependencyFingerprint: readFingerprint,
  constants: catalogUniqueArray(readPublishedConstant, ({ token }) => token),
};

const readShape = createStrictEdgeObjectReader({
  ...contractCatalogIdentityFields,
  templateStatus: createEdgeLiteralReader(
    CONTRACT_TEMPLATE_STATUSES.filter((status) => status !== 'retired'),
  ),
  configurationFingerprint: readFingerprint,
  familyContext: readFamilyContext,
  catalogRevision: createEdgeNullableReader(readContractRevision),
  linked: readEdgeBoolean,
  ready: readEdgeBoolean,
  selectionRequired: readEdgeBoolean,
  category: createEdgeNullableReader(readCatalogCategory),
  products: catalogUniqueArray(readCatalogResolvedProduct, ({ id }) => id),
  ...resolvedCatalogFields,
});

export function contractCatalogContextReader(
  request: ContractCatalogContextRequest,
) {
  return (value: unknown, path: string): ContractCatalogContext => {
    const context = readShape(value, path);
    const {
      templateId,
      familyId,
      familyContext,
      productId,
      product,
      category,
      products,
      linked,
      selectionRequired,
      ready,
      constants,
    } = context;
    const { categoryId, categoryStatus, allowCategoryOnly } = familyContext;
    assertEdgeContract(
      templateId === request.template_id &&
        productId === request.product_id &&
        familyId === familyContext.familyId,
      path,
      'the requested template, product and matching family identity',
    );
    assertEdgeContract(
      constants.every(({ token }, i) => !i || constants[i - 1].token < token),
      `${path}.constants`,
      'constants ordered by token',
    );
    assertEdgeContract(
      linked === (categoryId !== null) &&
        (categoryStatus === 'available'
          ? context.catalogRevision !== null && category?.id === categoryId
          : category === null),
      path,
      'the published category of the linked family',
    );
    const available = new Set(
      familyContext.products
        .filter((entry) => entry.status === 'available')
        .map((entry) => entry.productId),
    );
    assertEdgeContract(
      products.length === available.size &&
        products.every((entry) => available.has(entry.id)) &&
        (productId === null
          ? product === null
          : product !== null &&
            equalJson(
              product,
              products.find((entry) => entry.id === productId),
            )),
      path,
      'exactly the available products and the selected product',
    );
    assertEdgeContract(
      selectionRequired === (linked && !product && !allowCategoryOnly) &&
        (!linked || !ready || (category !== null && !selectionRequired)),
      path,
      'consistent selection requirements and publication readiness',
    );
    if (!linked || !ready) {
      assertEdgeContract(
        !context.addons.length &&
          !context.logistics.length &&
          !context.logisticsPolicies.length,
        path,
        'no dependent choices before a linked context is ready',
      );
    }
    assertContractCatalogItems(context, path);
    return context;
  };
}
