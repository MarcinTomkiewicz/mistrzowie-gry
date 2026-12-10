export const CATALOG_SERVICE_PRESET_KINDS = ['duration', 'participants', 'meetings'] as const;
export const CATALOG_PARAMETER_MODES = ['preset', 'custom', 'not_applicable'] as const;
export const CATALOG_FREQUENCY_UNITS = ['week', 'month'] as const;
export const CATALOG_COOPERATION_UNITS = ['day', 'week', 'month', 'semester', 'year'] as const;
export const CATALOG_COOPERATION_MODES = ['exact', 'minimum'] as const;
export const CATALOG_MAX_SERVICE_PRESET_NAME = 200;

export type CatalogServicePresetKind = typeof CATALOG_SERVICE_PRESET_KINDS[number];
export type CatalogFrequencyUnit = typeof CATALOG_FREQUENCY_UNITS[number];
export type CatalogCooperationUnit = typeof CATALOG_COOPERATION_UNITS[number];
export type CatalogCooperationMode = typeof CATALOG_COOPERATION_MODES[number];

export type CatalogParameterRange = { min: number | null; max: number | null };
export type CatalogFrequency = { count: number; interval: number; unit: CatalogFrequencyUnit };
export type CatalogCooperationLength = {
  mode: CatalogCooperationMode;
  count: number;
  unit: CatalogCooperationUnit;
};
export type CatalogMeetingParameters = {
  meetingCount: number | null;
  frequency: CatalogFrequency | null;
  cooperationLength: CatalogCooperationLength | null;
};

export type CatalogServiceValues = {
  duration: number;
  participants: CatalogParameterRange;
  meetings: CatalogMeetingParameters;
};

export type CatalogParameterSelection<T> =
  | { mode: 'preset'; presetId: string; value: null }
  | { mode: 'custom'; presetId: null; value: T }
  | { mode: 'not_applicable'; presetId: null; value: null };

export type CatalogServiceSelections = {
  [K in CatalogServicePresetKind]: CatalogParameterSelection<CatalogServiceValues[K]>;
};

export type CatalogResolvedParameters = {
  [K in CatalogServicePresetKind]: CatalogServiceValues[K] | null;
} & { facilitators: CatalogParameterRange | null };

type CatalogServicePresetsByKind = {
  [Kind in CatalogServicePresetKind]: {
    id: string;
    kind: Kind;
    data: { name: string; position: number; archived: boolean; value: CatalogServiceValues[Kind] };
  };
};

export type CatalogServicePreset<K extends CatalogServicePresetKind = CatalogServicePresetKind> = CatalogServicePresetsByKind[K];
