import type {
  CatalogParameterRange,
  CatalogResolvedParameters,
  CatalogServicePreset,
  CatalogServiceSelections,
} from './catalog-service-parameters.ts';
import type {
  CatalogPolicy,
  CatalogPriceEntry,
  CatalogQuantityOption,
  CatalogResolvedPriceEntry,
  CatalogVariantParameterKey,
} from './catalog-pricing.ts';
import type { FixedPrice } from './price.ts';
import type { RichContentSection } from './rich-content.ts';

export * from './catalog-pricing.ts';

export const CATALOG_STATES = ['draft', 'published'] as const;
export const CATALOG_TAX_MODES = ['gross', 'net'] as const;
export const CATALOG_DESCRIPTION_REQUIREMENT_KINDS = [
  'product',
  'addon',
] as const;
export const CATALOG_ADDON_CLASSIFICATIONS = [
  'addon',
  'variant',
  'logistics',
  'standard',
] as const;
export const CATALOG_MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export const CATALOG_LOGISTICS_PURPOSES = [
  'client_charge',
  'personnel_reimbursement',
] as const;

export const CATALOG_MAX_INTEGER = 2_147_483_647;
export const CATALOG_MAX_TEXT = 10_000;
export const CATALOG_MAX_SETTLEMENT_PARTY_NAME = 200;
export const CATALOG_MAX_DICTIONARY_NAME = 200;

export type CatalogVersion = (typeof CATALOG_STATES)[number];

type CatalogNamed = { name: string; position: number; archived: boolean };

export type CatalogCategory = {
  id: string;
  data: CatalogNamed & { taxDisplayMode: (typeof CATALOG_TAX_MODES)[number] };
};

export type CatalogSettlementParty = {
  id: string;
  data: CatalogNamed;
};

export type CatalogSettlementPartyReference = { id: string; name: string };

export type CatalogDescription = {
  id: string;
  definitionId: string | null;
  name: string;
  content: { sections: [RichContentSection & { title?: never }] };
  archived: boolean;
};

export type CatalogDescriptionTarget =
  | { scope: 'catalog'; targetId: null }
  | { scope: 'category'; targetId: string }
  | { scope: 'item'; targetId: string };

export type CatalogDescriptionRequirement = { required: boolean } & (
  | ({ kind: 'product' } & CatalogDescriptionTarget)
  | ({ kind: 'addon' } & Exclude<
      CatalogDescriptionTarget,
      { scope: 'category' }
    >)
);

export type CatalogDescriptionDefinition = {
  id: string;
  data: CatalogNamed & { requirements: CatalogDescriptionRequirement[] };
};

export type CatalogMealBand = {
  minMinutes: number;
  maxMinutes: number | null;
  itemId: string;
  priceVariantId: string;
};

export type CatalogMealDeductions = Record<
  (typeof CATALOG_MEALS)[number],
  number
>;
export type CatalogLogisticsPurpose =
  (typeof CATALOG_LOGISTICS_PURPOSES)[number];
export type CatalogLogisticsPolicy = {
  id: string;
  data: CatalogNamed & {
    purpose: CatalogLogisticsPurpose;
    mealBands: CatalogMealBand[];
    mealDeductions: CatalogMealDeductions;
  };
};

export type CatalogMealFacts = { travelMinutes: number } & Record<
  `${keyof CatalogMealDeductions}Provided`,
  boolean
>;

export type CatalogMealRequest = {
  state: CatalogVersion;
  purpose: CatalogLogisticsPurpose;
  policyId: string;
  facts: CatalogMealFacts;
};

export type CatalogMealCalculation = {
  policy: CatalogLogisticsPolicy;
  band: CatalogMealBand;
  selectedVariant: CatalogPriceEntry & {
    price: FixedPrice;
    chargeMode: 'selected';
    status: 'active';
  };
  facts: CatalogMealFacts;
  rate: number;
  deductionPercent: number;
  deductionAmount: number;
  payableAmount: number;
};

type CatalogItemFields = CatalogNamed &
  CatalogServiceSelections & {
    descriptions: CatalogDescription[];
    prices: CatalogPriceEntry[];
    variantParameterKeys: CatalogVariantParameterKey[];
    facilitators: CatalogParameterRange | null;
    settlementPartyIds: string[];
  };

export type CatalogProduct = {
  id: string;
  kind: 'product';
  categoryId: string;
  data: CatalogItemFields & { addonPolicy: null; classification: 'product' };
};

export type CatalogAddon = {
  id: string;
  kind: 'addon';
  categoryId: null;
  data: CatalogItemFields & {
    addonPolicy: CatalogPolicy;
    classification: (typeof CATALOG_ADDON_CLASSIFICATIONS)[number];
  };
};

export type CatalogItem = CatalogProduct | CatalogAddon;

export type CatalogOverrides = Partial<
  Pick<
    CatalogItemFields,
    | 'name'
    | 'descriptions'
    | 'prices'
    | 'duration'
    | 'participants'
    | 'meetings'
    | 'facilitators'
    | 'settlementPartyIds'
  > & { addonPolicy: Partial<CatalogPolicy> }
>;

export type CatalogArchivedOverrides = Omit<
  CatalogOverrides,
  'name' | 'addonPolicy'
> & {
  name?: unknown;
  addonPolicy?: Partial<Record<keyof CatalogPolicy, unknown>>;
};

export type CatalogRule = {
  id: string;
  categoryId: string | null;
  productId: string | null;
  addonId: string;
  data:
    | { archived: false; overrides: CatalogOverrides }
    | { archived: true; overrides: CatalogArchivedOverrides };
};

export type CatalogDocument = {
  categories: CatalogCategory[];
  items: CatalogItem[];
  rules: CatalogRule[];
  settlementParties: CatalogSettlementParty[];
  servicePresets: CatalogServicePreset[];
  descriptionDefinitions: CatalogDescriptionDefinition[];
  logisticsPolicies: CatalogLogisticsPolicy[];
};

export type CatalogOrderScope =
  { kind: 'category' } | { kind: 'product'; categoryId: string };

export type CatalogEntryChange =
  | { kind: 'category'; entry: CatalogCategory }
  | { kind: 'product'; entry: CatalogProduct }
  | { kind: 'addon'; entry: CatalogAddon };

export type CatalogChange =
  | CatalogEntryChange
  | { kind: 'rule'; entry: CatalogRule }
  | { kind: 'order'; scope: CatalogOrderScope; ids: readonly string[] }
  | { kind: 'settlementParties'; entries: CatalogSettlementParty[] }
  | { kind: 'servicePresets'; entries: CatalogServicePreset[] }
  | {
      kind: 'logisticsPolicies';
      entries: CatalogLogisticsPolicy[];
      tariffs: CatalogAddon[];
    }
  | { kind: 'descriptionDefinitions'; entries: CatalogDescriptionDefinition[] };

export type CatalogIssue = {
  kind:
    | 'conflict'
    | 'relations'
    | 'forbidden'
    | 'invalid'
    | 'requiredDescription'
    | 'unavailable'
    | 'contract'
    | 'failed';
  detail?: string;
};

export type CatalogState = {
  draftRevision: number;
  publishedRevision: number | null;
  previewedRevision: number | null;
  previewFingerprint: string | null;
  publishedAt: string | null;
  draft: CatalogDocument;
  published: CatalogDocument | null;
};

export type CatalogContextRequest = {
  categoryId: string;
  productId: string | null;
  state: CatalogVersion;
};

type CatalogResolvedItemFields = {
  resolvedPrices: CatalogResolvedPriceEntry[];
  settlementParties: CatalogSettlementPartyReference[];
  resolvedParameters: CatalogResolvedParameters;
};

export type CatalogResolvedAddon = Omit<CatalogAddon, 'categoryId'> &
  CatalogResolvedItemFields & {
    categoryRuleId: string | null;
    productRuleId: string | null;
  };

export type CatalogResolvedLogistics = CatalogResolvedAddon & {
  logisticsPurpose: CatalogLogisticsPurpose;
};
export type CatalogResolvedProduct = CatalogProduct &
  CatalogResolvedItemFields & { quantityOptions: CatalogQuantityOption[] };

export type CatalogContext = {
  revision: number;
  state: CatalogVersion;
  category: CatalogCategory;
  product: CatalogResolvedProduct | null;
  addons: CatalogResolvedAddon[];
  logistics: CatalogResolvedLogistics[];
  logisticsPolicies: CatalogLogisticsPolicy[];
};
