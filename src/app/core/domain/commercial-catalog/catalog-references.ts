import { CATALOG_SERVICE_PRESET_KINDS, type CatalogServicePresetKind } from '../../types/catalog-service-parameters';
import type { CatalogDocument, CatalogOverrides } from '../../types/commercial-catalog';

export function catalogReferenceCheck(document: CatalogDocument) {
  const parties = new Map(document.settlementParties.map(({ id, data }) => [id, data]));
  const presets = new Map(document.servicePresets.map((preset) => [preset.id, preset]));
  const definitions = new Map(document.descriptionDefinitions.map(({ id, data }) => [id, data]));
  const defaultKinds = new Set(document.servicePresets.filter(({ data }) => data.isDefault && !data.archived)
    .map(({ kind }) => kind));

  return function validLinks(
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
  };
}
