import { isCatalogDescriptionItemTarget } from '../../domain/commercial-catalog/catalog-descriptions';
import { hasDuplicateActiveCatalogNames } from '../../domain/commercial-catalog/catalog-names';
import { allowsCatalogParameters } from '../../domain/commercial-catalog/catalog-prices';
import { catalogReferenceCheck } from '../../domain/commercial-catalog/catalog-references';
import { hasDuplicateServicePresetNames } from '../../domain/commercial-catalog/catalog-service-presets';
import { hasDuplicateActiveSettlementPartyNames } from '../../domain/commercial-catalog/catalog-settlement-parties';
import {
  CATALOG_STATES,
  CATALOG_TAX_MODES,
  type CatalogContext,
  type CatalogDocument,
  type CatalogRule,
  type CatalogState,
} from '../../types/commercial-catalog';
import type { CommercialTaxDisplayMode } from '../../types/commercial-page';
import {
  assertEdgeContract,
  createEdgeLiteralReader,
  createEdgeNullableReader,
  readEdgeBoolean,
  readEdgeNullableTimestamp,
  readEdgeObject,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  assertCatalogTariffs,
  assertResolvedCatalogItems,
  resolvedCatalogFields,
} from './catalog-context.contract';
import {
  catalogUniqueArray,
  readCatalogId,
  readCatalogNullableId,
  readCatalogPosition,
  readCatalogRevision,
  readCatalogSettlementPartyName,
  readCatalogText,
  readNullableFingerprint,
} from './catalog-fields';
import {
  readArchivedCatalogOverrides,
  readCatalogItem,
  readCatalogOverrides,
} from './catalog-items.contract';
import {
  readDescriptionDefinitions,
  readLogisticsPolicies,
} from './catalog-policies.contract';
import { readCatalogServicePreset } from './catalog-service-parameters.contract';

export const readCatalogCategory = createStrictEdgeObjectReader({
  id: readCatalogId,
  data: createStrictEdgeObjectReader({
    name: readCatalogText,
    position: readCatalogPosition,
    archived: readEdgeBoolean,
    taxDisplayMode: createEdgeLiteralReader(
      CATALOG_TAX_MODES satisfies readonly CommercialTaxDisplayMode[],
    ),
  }),
});

const readSettlementParty = createStrictEdgeObjectReader({
  id: readCatalogId,
  data: createStrictEdgeObjectReader({
    name: readCatalogSettlementPartyName,
    position: readCatalogPosition,
    archived: readEdgeBoolean,
  }),
});

const readRuleData = createStrictEdgeObjectReader({
  archived: readEdgeBoolean,
  overrides: readEdgeObject,
});

const readRule = createStrictEdgeObjectReader({
  id: readCatalogId,
  categoryId: readCatalogNullableId,
  productId: readCatalogNullableId,
  addonId: readCatalogId,
  data: (value: unknown, path: string): CatalogRule['data'] => {
    const { archived, overrides } = readRuleData(value, path);
    const overridesPath = `${path}.overrides`;
    assertEdgeContract(
      Object.keys(overrides).length > 0,
      overridesPath,
      'non-empty catalog overrides',
    );
    return archived
      ? {
          archived,
          overrides: readArchivedCatalogOverrides(overrides, overridesPath),
        }
      : { archived, overrides: readCatalogOverrides(overrides, overridesPath) };
  },
});

const readDocumentShape = createStrictEdgeObjectReader({
  categories: catalogUniqueArray(readCatalogCategory, ({ id }) => id),
  items: catalogUniqueArray(readCatalogItem, ({ id }) => id),
  rules: catalogUniqueArray(readRule, ({ id }) => id),
  settlementParties: catalogUniqueArray(readSettlementParty, ({ id }) => id),
  servicePresets: catalogUniqueArray(readCatalogServicePreset, ({ id }) => id),
  descriptionDefinitions: readDescriptionDefinitions,
  logisticsPolicies: readLogisticsPolicies,
});

export function readCatalogDocument(
  value: unknown,
  path: string,
): CatalogDocument {
  const document = readDocumentShape(value, path);
  const categories = new Map(
    document.categories.map(({ id, data }) => [id, data]),
  );
  const items = new Map(document.items.map((item) => [item.id, item]));
  const validLinks = catalogReferenceCheck(document);
  assertEdgeContract(
    !hasDuplicateActiveSettlementPartyNames(document.settlementParties),
    `${path}.settlementParties`,
    'unique active settlement party names',
  );
  const defaults = document.servicePresets.filter(({ data }) => data.isDefault);
  const defaultKinds = new Set(defaults.map(({ kind }) => kind));
  assertEdgeContract(
    !hasDuplicateServicePresetNames(document.servicePresets) &&
      defaults.every(({ data }) => !data.archived) &&
      defaultKinds.size === defaults.length,
    `${path}.servicePresets`,
    'unique active names and at most one active default per kind',
  );

  assertEdgeContract(
    !hasDuplicateActiveCatalogNames(
      document.descriptionDefinitions.map(({ data }) => data),
    ) &&
      document.descriptionDefinitions.every(({ data }) =>
        data.archived
          ? !data.requirements.length
          : data.requirements.every(({ kind, scope, targetId }) => {
              if (scope === 'catalog') return true;
              if (scope === 'category')
                return (
                  kind === 'product' &&
                  categories.get(targetId)?.archived === false
                );
              return isCatalogDescriptionItemTarget(items.get(targetId), kind);
            }),
      ),
    `${path}.descriptionDefinitions`,
    'unique names and valid requirement targets',
  );

  for (const item of document.items) {
    if (item.kind === 'product') {
      const category = categories.get(item.categoryId);
      assertEdgeContract(
        !!category && (item.data.archived || !category.archived),
        path,
        'an existing product category',
      );
    }
    assertEdgeContract(
      validLinks(item.data, item.data.archived),
      path,
      'valid catalog item references',
    );
  }

  const scopes = new Set<string>();
  for (const { categoryId, productId, addonId, data } of document.rules) {
    const addon = items.get(addonId);
    const product = productId === null ? undefined : items.get(productId);
    const target =
      categoryId !== null
        ? categories.get(categoryId)
        : product?.kind === 'product'
          ? product.data
          : undefined;
    const scope = `${categoryId}:${productId}:${addonId}`;
    assertEdgeContract(
      (categoryId === null) !== (productId === null) &&
        !scopes.has(scope) &&
        !!target &&
        addon?.kind === 'addon' &&
        addon.data.classification !== 'logistics',
      path,
      'a unique category or product rule',
    );
    scopes.add(scope);
    assertEdgeContract(
      validLinks(data.overrides, data.archived) &&
        (data.archived || (!addon.data.archived && !target.archived)) &&
        (!data.overrides.prices ||
          allowsCatalogParameters(
            addon.data.variantParameterKeys,
            data.overrides.prices,
          )),
      path,
      'valid rule references and permissions',
    );
  }
  assertCatalogTariffs(document.logisticsPolicies, items, path);
  return document;
}

const readNullableRevision = createEdgeNullableReader(readCatalogRevision);

export const readCatalogState = createStrictEdgeObjectReader({
  draftRevision: readCatalogRevision,
  publishedRevision: readNullableRevision,
  previewedRevision: readNullableRevision,
  previewFingerprint: readNullableFingerprint,
  publishedAt: readEdgeNullableTimestamp,
  draft: readCatalogDocument,
  published: createEdgeNullableReader(readCatalogDocument),
}) satisfies (value: unknown, path: string) => CatalogState;

const readCatalogContextShape = createStrictEdgeObjectReader({
  revision: readCatalogRevision,
  state: createEdgeLiteralReader(CATALOG_STATES),
  category: readCatalogCategory,
  ...resolvedCatalogFields,
});

export function readCatalogContext(
  value: unknown,
  path: string,
): CatalogContext {
  const context = readCatalogContextShape(value, path);
  assertResolvedCatalogItems(
    context.category,
    context.product ? [context.product] : [],
    context,
    path,
  );
  return context;
}
