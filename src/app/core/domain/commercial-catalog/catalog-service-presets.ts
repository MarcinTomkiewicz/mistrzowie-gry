import {
  CATALOG_SERVICE_PRESET_KINDS, type CatalogParameterRange, type CatalogServicePreset,
  type CatalogServicePresetKind, type CatalogServiceSelections,
} from '../../types/catalog-service-parameters';
import type { CatalogDocument } from '../../types/commercial-catalog';
import { hasDuplicateActiveCatalogNames } from './catalog-names';

export function isCatalogParameterRange({ min, max }: CatalogParameterRange): boolean {
  return (min !== null || max !== null) && (min === null || max === null || min <= max);
}

export function hasDuplicateServicePresetNames(presets: readonly CatalogServicePreset[]): boolean {
  return CATALOG_SERVICE_PRESET_KINDS.some((kind) =>
    hasDuplicateActiveCatalogNames(presets.filter((entry) => entry.kind === kind).map(({ data }) => data)),
  );
}

export function hasActiveServicePresetReference(
  draft: CatalogDocument, kind: CatalogServicePresetKind, archivedIds: ReadonlySet<string>, hasDefault: boolean,
): boolean {
  const brokenReference = (fields: Partial<CatalogServiceSelections>) => {
    const selection = fields[kind];
    return selection?.mode === 'inherit' ? !hasDefault : selection?.mode === 'preset' && archivedIds.has(selection.presetId);
  };
  return draft.items.some(({ data }) => !data.archived && brokenReference(data)) ||
    draft.rules.some(({ data }) => !data.archived && brokenReference(data.overrides));
}

export function defaultCatalogPreset<K extends CatalogServicePresetKind>(
  presets: readonly CatalogServicePreset[], kind: K,
): CatalogServicePreset<K> | undefined {
  return presets.find((entry): entry is CatalogServicePreset<K> =>
    entry.kind === kind && !entry.data.archived && entry.data.isDefault);
}

export function getCatalogServicePresets<K extends CatalogServicePresetKind>(
  presets: readonly CatalogServicePreset[], kind: K,
): CatalogServicePreset<K>[] {
  return presets.filter((entry): entry is CatalogServicePreset<K> => entry.kind === kind)
    .sort((a, b) => a.data.position - b.data.position || a.id.localeCompare(b.id));
}

export function catalogSelectionPreset<K extends CatalogServicePresetKind>(
  presets: readonly CatalogServicePreset[], kind: K, choice: string,
): CatalogServicePreset<K> | undefined {
  if (choice === 'inherit') return defaultCatalogPreset(presets, kind);
  if (choice === 'custom' || choice === 'not_applicable') return undefined;
  const preset = presets.find((entry): entry is CatalogServicePreset<K> => entry.kind === kind && entry.id === choice);
  if (!preset) throw new TypeError(`Catalog service preset ${choice} is missing for kind ${kind}.`);
  return preset;
}
