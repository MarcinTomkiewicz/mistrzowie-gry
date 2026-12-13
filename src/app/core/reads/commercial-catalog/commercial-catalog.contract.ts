import { isCatalogDescriptionItemTarget } from '../../domain/commercial-catalog/catalog-descriptions';
import { hasDuplicateActiveCatalogNames } from '../../domain/commercial-catalog/catalog-names';
import { allowsCatalogParameters, isActiveMealTariff, isCatalogTier } from '../../domain/commercial-catalog/catalog-prices';
import { hasDuplicateServicePresetNames } from '../../domain/commercial-catalog/catalog-service-presets';
import { hasDuplicateActiveSettlementPartyNames } from '../../domain/commercial-catalog/catalog-settlement-parties';
import { CATALOG_SERVICE_PRESET_KINDS, type CatalogServicePresetKind } from '../../types/catalog-service-parameters';
import {
  CATALOG_LOGISTICS_PURPOSES, CATALOG_STATES, CATALOG_TAX_MODES, type CatalogContext, type CatalogDocument,
  type CatalogItem, type CatalogOverrides, type CatalogResolvedLogistics, type CatalogRule, type CatalogState,
} from '../../types/commercial-catalog';
import {
  assertEdgeContract, createEdgeLiteralReader, createEdgeNullableReader,
  readEdgeBoolean, readEdgeNullableTimestamp, readEdgeObject, readEdgeString,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  catalogUniqueArray, readCatalogId, readCatalogNullableId, readCatalogPosition, readCatalogRevision,
  readCatalogSettlementPartyName, readCatalogText,
} from './catalog-fields';
import {
  readArchivedCatalogOverrides, readCatalogItem, readCatalogOverrides, readCatalogResolvedAddon,
  readCatalogResolvedLogistics, readCatalogResolvedProduct,
} from './catalog-items.contract';
import { readDescriptionDefinitions, readLogisticsPolicies } from './catalog-policies.contract';
import { readCatalogServicePreset } from './catalog-service-parameters.contract';

const readCategory = createStrictEdgeObjectReader({
  id: readCatalogId,
  data: createStrictEdgeObjectReader({
    name: readCatalogText,
    position: readCatalogPosition,
    archived: readEdgeBoolean,
    taxDisplayMode: createEdgeLiteralReader(CATALOG_TAX_MODES),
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
    assertEdgeContract(Object.keys(overrides).length > 0, overridesPath, 'non-empty catalog overrides');
    return archived
      ? { archived, overrides: readArchivedCatalogOverrides(overrides, overridesPath) }
      : { archived, overrides: readCatalogOverrides(overrides, overridesPath) };
  },
});

const readDocumentShape = createStrictEdgeObjectReader({
  categories: catalogUniqueArray(readCategory, ({ id }) => id),
  items: catalogUniqueArray(readCatalogItem, ({ id }) => id),
  rules: catalogUniqueArray(readRule, ({ id }) => id),
  settlementParties: catalogUniqueArray(readSettlementParty, ({ id }) => id),
  servicePresets: catalogUniqueArray(readCatalogServicePreset, ({ id }) => id),
  descriptionDefinitions: readDescriptionDefinitions,
  logisticsPolicies: readLogisticsPolicies,
});

function readDocument(value: unknown, path: string): CatalogDocument {
  const document = readDocumentShape(value, path);
  const categories = new Map(document.categories.map(({ id, data }) => [id, data]));
  const items = new Map(document.items.map((item) => [item.id, item]));
  const parties = new Map(document.settlementParties.map(({ id, data }) => [id, data]));
  const presets = new Map(document.servicePresets.map((preset) => [preset.id, preset]));
  const definitions = new Map(document.descriptionDefinitions.map(({ id, data }) => [id, data]));
  assertEdgeContract(!hasDuplicateActiveSettlementPartyNames(document.settlementParties),
    `${path}.settlementParties`, 'unique active settlement party names');
  const defaults = document.servicePresets.filter(({ data }) => data.isDefault);
  const defaultKinds = new Set(defaults.map(({ kind }) => kind));
  assertEdgeContract(!hasDuplicateServicePresetNames(document.servicePresets) &&
    defaults.every(({ data }) => !data.archived) && defaultKinds.size === defaults.length,
    `${path}.servicePresets`, 'unique active names and at most one active default per kind');

  assertEdgeContract(!hasDuplicateActiveCatalogNames([...definitions.values()]) &&
    document.descriptionDefinitions.every(({ data }) => data.archived ? !data.requirements.length :
      data.requirements.every(({ kind, scope, targetId }) => {
        if (scope === 'catalog') return true;
        if (scope === 'category') return kind === 'product' && categories.get(targetId)?.archived === false;
        return isCatalogDescriptionItemTarget(items.get(targetId), kind);
      })), `${path}.descriptionDefinitions`, 'unique names and valid requirement targets');

  function validLinks(
    fields: Pick<CatalogOverrides, 'settlementPartyIds' | 'descriptions' | CatalogServicePresetKind>, archived: boolean,
  ): boolean {
    if (fields.settlementPartyIds?.some((id) => !parties.has(id) || (!archived && parties.get(id)?.archived))) return false;
    if (fields.descriptions?.some(({ definitionId, archived: descriptionArchived }) => {
      if (definitionId === null) return false;
      const definition = definitions.get(definitionId);
      return !definition || (!archived && !descriptionArchived && definition.archived);
    })) return false;
    return CATALOG_SERVICE_PRESET_KINDS.every((kind) => {
      const selection = fields[kind];
      if (selection?.mode === 'inherit') return defaultKinds.has(kind);
      if (selection?.mode !== 'preset') return true;
      const preset = presets.get(selection.presetId);
      return preset?.kind === kind && (archived || !preset.data.archived);
    });
  }

  for (const item of document.items) {
    if (item.kind === 'product') {
      const category = categories.get(item.categoryId);
      assertEdgeContract(!!category && (item.data.archived || !category.archived), path, 'an existing product category');
    }
    assertEdgeContract(validLinks(item.data, item.data.archived), path, 'valid catalog item references');
  }

  const scopes = new Set<string>();
  for (const { categoryId, productId, addonId, data } of document.rules) {
    const addon = items.get(addonId);
    const product = productId === null ? undefined : items.get(productId);
    const target = categoryId !== null ? categories.get(categoryId) : product?.kind === 'product' ? product.data : undefined;
    const scope = `${categoryId}:${productId}:${addonId}`;
    assertEdgeContract((categoryId === null) !== (productId === null) && !scopes.has(scope) && !!target &&
      addon?.kind === 'addon' && addon.data.classification !== 'logistics', path, 'a unique category or product rule');
    scopes.add(scope);
    assertEdgeContract(validLinks(data.overrides, data.archived) &&
      (data.archived || (!addon.data.archived && !target.archived)) &&
      (!data.overrides.prices || allowsCatalogParameters(addon.data.variantParameterKeys, data.overrides.prices)),
      path, 'valid rule references and permissions');
  }
  validateTariffs(document.logisticsPolicies, items, path);
  return document;
}

function validateTariffs(
  logisticsPolicies: CatalogDocument['logisticsPolicies'],
  items: ReadonlyMap<string, CatalogItem | CatalogResolvedLogistics>,
  path: string,
): void {
  const purposes = new Map<string, string>();
  for (const purpose of CATALOG_LOGISTICS_PURPOSES) {
    const policies = logisticsPolicies.filter(({ data }) => data.purpose === purpose);
    assertEdgeContract(!hasDuplicateActiveCatalogNames(policies.map(({ data }) => data)), path, 'unique policy names by purpose');
    for (const { data } of policies) {
      for (const { itemId, priceVariantId } of data.mealBands) {
        const tariff = items.get(itemId);
        assertEdgeContract(tariff?.data.classification === 'logistics' &&
          (!('logisticsPurpose' in tariff) || tariff.logisticsPurpose === purpose) &&
          (!purposes.has(itemId) || purposes.get(itemId) === purpose), path, 'a tariff with one purpose');
        purposes.set(itemId, purpose);
        assertEdgeContract(data.archived || isActiveMealTariff(tariff.data, priceVariantId), path, 'an active meal tariff');
      }
    }
  }
}

const readNullableRevision = createEdgeNullableReader(readCatalogRevision);

export const readCatalogState = createStrictEdgeObjectReader({
  draftRevision: readCatalogRevision,
  publishedRevision: readNullableRevision,
  previewedRevision: readNullableRevision,
  previewFingerprint: createEdgeNullableReader((value, path) => {
    const fingerprint = readEdgeString(value, path);
    assertEdgeContract(/^[0-9a-f]{32}$/.test(fingerprint), path, 'a catalog fingerprint');
    return fingerprint;
  }),
  publishedAt: readEdgeNullableTimestamp,
  draft: readDocument,
  published: createEdgeNullableReader(readDocument),
}) satisfies (value: unknown, path: string) => CatalogState;

const readCatalogContextShape = createStrictEdgeObjectReader({
  revision: readCatalogRevision,
  state: createEdgeLiteralReader(CATALOG_STATES),
  category: readCategory,
  product: createEdgeNullableReader(readCatalogResolvedProduct),
  addons: catalogUniqueArray(readCatalogResolvedAddon, ({ id }) => id),
  logistics: catalogUniqueArray(readCatalogResolvedLogistics, ({ id }) => id),
  logisticsPolicies: readLogisticsPolicies,
});

export function readCatalogContext(value: unknown, path: string): CatalogContext {
  const context = readCatalogContextShape(value, path);
  const { category, product, addons, logistics, logisticsPolicies } = context;
  const items = product ? [product, ...addons, ...logistics] : [...addons, ...logistics];
  assertEdgeContract(!category.data.archived && (!product || product.categoryId === category.id) &&
    new Set(items.map(({ id }) => id)).size === items.length && items.every(({ data, resolvedPrices }) => {
      const ids = new Set(resolvedPrices.map(({ id }) => id));
      return !data.archived && ids.size === data.prices.length && data.prices.every(({ id }) => ids.has(id)) &&
        allowsCatalogParameters(data.variantParameterKeys, data.prices) &&
        allowsCatalogParameters(data.variantParameterKeys, resolvedPrices);
    }), path, 'active context items with corresponding resolved variants');
  if (product) {
    const options = new Set(product.quantityOptions.map(({ priceVariantId }) => priceVariantId));
    const selected = product.resolvedPrices.filter(({ status, chargeMode }) => status === 'active' && chargeMode === 'selected');
    const tiered = product.resolvedPrices.some(({ chargeMode }) => isCatalogTier(chargeMode));
    assertEdgeContract(options.has(null) === tiered && options.size === selected.length + Number(tiered) &&
      selected.every(({ id }) => options.has(id)), path, 'quantity options for active selected prices or tiers');
    assertEdgeContract(product.quantityOptions.every(({ quantitySource, integerOnly }) =>
      integerOnly === !['hours', 'facilitator_hours', 'kilometers'].includes(quantitySource)),
    path, 'quantity precision matching the source');
  }
  assertEdgeContract(addons.every(({ data }) => data.classification !== 'logistics') &&
    logistics.every(({ data, categoryRuleId, productRuleId }) => data.classification === 'logistics' &&
      categoryRuleId === null && productRuleId === null) && logisticsPolicies.every(({ data }) => !data.archived),
    path, 'separate add-ons and logistics without tariff rules');
  validateTariffs(logisticsPolicies, new Map(logistics.map((tariff) => [tariff.id, tariff])), path);
  return context;
}
