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

export function hasActiveServicePresetReference(draft: CatalogDocument, preset: CatalogServicePreset): boolean {
  const refersToPreset = (fields: Partial<CatalogServiceSelections>) => fields[preset.kind]?.presetId === preset.id;
  return draft.items.some(({ data }) => !data.archived && refersToPreset(data)) ||
    draft.rules.some(({ data }) => !data.archived && refersToPreset(data.overrides));
}

export function getCatalogServicePresets<K extends CatalogServicePresetKind>(
  presets: readonly CatalogServicePreset[], kind: K,
): CatalogServicePreset<K>[] {
  return presets.filter((entry): entry is CatalogServicePreset<K> => entry.kind === kind)
    .sort((a, b) => a.data.position - b.data.position || a.id.localeCompare(b.id));
}

export function requireCatalogServicePreset<K extends CatalogServicePresetKind>(
  presets: readonly CatalogServicePreset[], kind: K, id: string,
): CatalogServicePreset<K> {
  const preset = presets.find((entry): entry is CatalogServicePreset<K> => entry.kind === kind && entry.id === id);
  if (!preset) throw new TypeError(`Catalog service preset ${id} is missing for kind ${kind}.`);
  return preset;
}
