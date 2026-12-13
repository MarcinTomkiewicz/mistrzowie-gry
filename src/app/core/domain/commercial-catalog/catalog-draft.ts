import {
  CATALOG_MAX_INTEGER, type CatalogAddon, type CatalogCategory, type CatalogChange, type CatalogDocument,
  type CatalogOrderScope, type CatalogProduct,
} from '../../types/commercial-catalog';
import { hasActiveCatalogDescriptionReference } from './catalog-descriptions';
import { changedTariffPurpose, validMealTariffs } from './catalog-logistics';
import { allowsCatalogParameters, isActiveMealTariff } from './catalog-prices';
import { catalogRuleUpdate, hasInvalidCatalogRuleLinks } from './catalog-rules';
import { hasActiveServicePresetReference } from './catalog-service-presets';
import { hasActiveSettlementPartyReferences } from './catalog-settlement-parties';

type OrderedEntry = CatalogCategory | CatalogProduct;
type PositionedEntry = OrderedEntry | CatalogAddon;
const POSITION_STEP = 10;

export function compareCatalogEntries(a: PositionedEntry, b: PositionedEntry): number {
  return a.data.position - b.data.position || a.data.name.localeCompare(b.data.name, 'pl') || a.id.localeCompare(b.id);
}

export function archiveCatalogEntry<T extends PositionedEntry>(entry: T): T {
  return { ...entry, data: { ...entry.data, archived: true } };
}

export function nextCatalogItemPosition(draft: CatalogDocument): number {
  const last = draft.items.reduce((max, entry) => Math.max(max, entry.data.position), -1);
  return Math.min(last + 1, CATALOG_MAX_INTEGER);
}

export function getCatalogOrderEntries(draft: CatalogDocument, scope: CatalogOrderScope): OrderedEntry[] {
  const entries = scope.kind === 'category' ? draft.categories
    : draft.items.filter((item): item is CatalogProduct => item.kind === 'product' && item.categoryId === scope.categoryId);
  return entries.filter(({ data }) => !data.archived).sort(compareCatalogEntries);
}

export function updateCatalogDraft(draft: CatalogDocument, change: CatalogChange): CatalogDocument | null {
  if (change.kind === 'rule') {
    const rule = catalogRuleUpdate(draft, change.entry);
    return rule ? { ...draft, rules: replaceEntry(draft.rules, rule) } : null;
  }
  if (change.kind === 'settlementParties') return { ...draft, settlementParties: change.entries };
  if (change.kind === 'descriptionDefinitions') return { ...draft, descriptionDefinitions: change.entries };
  if (change.kind === 'logisticsPolicies') {
    const policies = new Map(change.entries.map((entry) => [entry.id, entry]));
    const items = [...draft.items, ...change.tariffs];
    if (policies.size !== change.entries.length || new Set(items.map(({ id }) => id)).size !== items.length) return null;
    for (const previous of draft.logisticsPolicies) {
      const current = policies.get(previous.id);
      if (!current || current.data.purpose !== previous.data.purpose || current.data.position !== previous.data.position ||
        (previous.data.archived && !current.data.archived)) return null;
      if (current.data.archived) policies.set(previous.id, { id: previous.id, data: { ...previous.data, archived: true } });
    }
    const logisticsPolicies = [...policies.values()];
    return changedTariffPurpose(draft, logisticsPolicies) ? null : { ...draft, items, logisticsPolicies };
  }
  if (change.kind === 'servicePresets') {
    const updated = new Map([...draft.servicePresets, ...change.entries].map((entry) => [entry.id, entry]));
    return { ...draft, servicePresets: [...updated.values()] };
  }

  if (change.kind === 'order') {
    const entries = getCatalogOrderEntries(draft, change.scope);
    const ids = new Set(change.ids);
    if (ids.size < 2 || ids.size !== change.ids.length || entries.length !== ids.size ||
      entries.some(({ id }) => !ids.has(id))) return null;

    return applyOrder(draft, change.scope, change.ids);
  }

  if (change.kind === 'category') {
    const updated = { ...draft, categories: replaceEntry(draft.categories, change.entry) };
    return draft.categories.some(({ id }) => id === change.entry.id)
      ? updated : appendToOrder(draft, updated, { kind: 'category' }, change.entry.id);
  }

  const { entry, kind } = change;
  const previous = draft.items.find(({ id }) => id === entry.id);
  if (entry.kind !== kind || previous?.data.archived) return null;
  if (kind === 'addon') {
    if (!previous) {
      if (entry.data.archived) return null;
      const data = { ...entry.data, position: nextCatalogItemPosition(draft) };
      return { ...draft, items: [...draft.items, { ...entry, data }] };
    }
    if (previous.kind !== 'addon' ||
      (previous.data.classification === 'logistics') !== (entry.data.classification === 'logistics')) return null;
    const updated = entry.data.archived
      ? archiveCatalogEntry(previous)
      : { ...entry, data: { ...entry.data, position: previous.data.position } };
    return { ...draft, items: replaceEntry(draft.items, updated) };
  }

  if (previous?.kind === 'addon') return null;
  const updated = { ...draft, items: replaceEntry(draft.items, entry) };
  return previous?.categoryId === entry.categoryId ? updated
    : appendToOrder(draft, updated, { kind: 'product', categoryId: entry.categoryId }, entry.id);
}

export function hasActiveCatalogRelations(draft: CatalogDocument, change: CatalogChange): boolean {
  if (change.kind === 'order') return false;
  if (change.kind === 'rule') return hasInvalidCatalogRuleLinks(draft, change.entry);
  if (change.kind === 'logisticsPolicies') {
    const items = new Map(draft.items.map((item) => [item.id, item]));
    const linked = new Set(draft.logisticsPolicies.filter(({ data }) => !data.archived)
      .flatMap(({ data }) => data.mealBands.map(({ itemId }) => itemId)));
    return change.tariffs.some(({ id }) => !linked.has(id)) || !validMealTariffs(draft.logisticsPolicies, items);
  }
  if (change.kind === 'descriptionDefinitions') {
    return change.entries.some(({ id, data }) => data.archived && hasActiveCatalogDescriptionReference(draft, id));
  }
  if (change.kind === 'settlementParties') {
    return change.entries.some(({ id, data }) => data.archived && hasActiveSettlementPartyReferences(draft, id));
  }
  if (change.kind === 'servicePresets') {
    const changedKinds = new Set(change.entries.map(({ kind }) => kind));
    return [...changedKinds].some((kind) => {
      const presets = draft.servicePresets.filter((entry) => entry.kind === kind);
      const archivedIds = new Set(presets.filter(({ data }) => data.archived).map(({ id }) => id));
      const hasDefault = presets.some(({ data }) => data.isDefault && !data.archived);
      return hasActiveServicePresetReference(draft, kind, archivedIds, hasDefault);
    });
  }

  const { entry, kind } = change;
  if (kind === 'addon') {
    const { variantParameterKeys } = entry.data;
    if (draft.logisticsPolicies.some(({ data }) => !data.archived && data.mealBands.some(({ itemId, priceVariantId }) =>
      itemId === entry.id && !isActiveMealTariff(entry.data, priceVariantId)))) return true;
    if (!entry.data.archived) {
      return draft.rules.some(({ data, addonId }) => !data.archived && addonId === entry.id &&
        data.overrides.prices && !allowsCatalogParameters(variantParameterKeys, data.overrides.prices));
    }
  }
  if (!entry.data.archived) return false;
  const scope = kind === 'category' ? 'category' : 'item';
  if (draft.descriptionDefinitions.some(({ data }) => !data.archived &&
    data.requirements.some((requirement) => requirement.scope === scope && requirement.targetId === entry.id))) return true;
  if (kind === 'category' && draft.items.some(
    (item) => item.categoryId === entry.id && !item.data.archived,
  )) return true;

  return draft.rules.some((rule) => !rule.data.archived &&
    (kind === 'category' ? rule.categoryId : kind === 'addon' ? rule.addonId : rule.productId) === entry.id);
}

function appendToOrder(before: CatalogDocument, after: CatalogDocument, scope: CatalogOrderScope, id: string): CatalogDocument | null {
  const entries = getCatalogOrderEntries(before, scope);
  const last = entries.at(-1)?.data.position ?? 0;
  if (last + POSITION_STEP <= CATALOG_MAX_INTEGER) {
    return applyPositions(after, scope, new Map([[id, last + POSITION_STEP]]));
  }

  return applyOrder(after, scope, [...entries.map((entry) => entry.id), id]);
}

function applyOrder(draft: CatalogDocument, scope: CatalogOrderScope, ids: readonly string[]): CatalogDocument | null {
  if (ids.length > Math.floor(CATALOG_MAX_INTEGER / POSITION_STEP)) return null;
  return applyPositions(draft, scope, new Map(ids.map((id, index) => [id, (index + 1) * POSITION_STEP])));
}

function applyPositions(draft: CatalogDocument, scope: CatalogOrderScope, positions: ReadonlyMap<string, number>): CatalogDocument {
  function withPosition<T extends OrderedEntry>(entry: T): T {
    const position = positions.get(entry.id);
    return position === undefined || entry.data.archived || entry.data.position === position
      ? entry : { ...entry, data: { ...entry.data, position } };
  }

  return scope.kind === 'category'
    ? { ...draft, categories: draft.categories.map(withPosition) }
    : { ...draft, items: draft.items.map((item) =>
        item.kind === 'product' && item.categoryId === scope.categoryId ? withPosition(item) : item,
      ) };
}

function replaceEntry<T extends { id: string }>(entries: T[], entry: T): T[] {
  return entries.some(({ id }) => id === entry.id)
    ? entries.map((current) => current.id === entry.id ? entry : current)
    : [...entries, entry];
}
