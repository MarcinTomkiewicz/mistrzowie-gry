import { BILLING_UNITS, PERCENTAGE_BASES } from '../configs/price.config';
import type { CommercialTaxDisplayMode } from './commercial-page';
import type {
  CatalogFrequency, CatalogParameterRange, CatalogResolvedParameters, CatalogServicePreset, CatalogServiceSelections,
} from './catalog-service-parameters';
import type { BillingUnit, FixedPrice, Price, PriceType } from './price';
import type { RichContentSection } from './rich-content';

export const CATALOG_STATES = ['draft', 'published'] as const;
export const CATALOG_TAX_MODES = ['gross', 'net'] as const satisfies readonly CommercialTaxDisplayMode[];
export const CATALOG_BILLING_PERIODS = ['session', 'day', 'week', 'month', 'semester', 'package', 'event', 'year'] as const;
export const CATALOG_TIER_MODES = ['volume', 'graduated', 'flat'] as const;
export const CATALOG_CHARGE_MODES = ['selected', 'reference', ...CATALOG_TIER_MODES] as const;
export const CATALOG_PRICE_STATUSES = ['active', 'planned'] as const;
export const CATALOG_PRICE_UNITS = [
  ...BILLING_UNITS.filter((unit) => unit !== 'table' && unit !== 'table_hour'), 'facilitator_hour',
] as const;
export const CATALOG_PRICE_PERCENTAGE_BASES = PERCENTAGE_BASES.filter((basis) => basis !== 'table');
export const CATALOG_NUMERIC_PRICE_PARAMETERS = ['durationMinutes', 'meetingCount'] as const;
export const CATALOG_VARIANT_PARAMETER_KEYS = [...CATALOG_NUMERIC_PRICE_PARAMETERS, 'frequency'] as const;
export const CATALOG_TIER_SOURCES = ['facilitators', 'participants', 'participants_per_facilitator'] as const;
export const CATALOG_AVAILABILITIES = ['paid', 'included', 'unavailable', 'client_provided'] as const;
export const CATALOG_QUANTITY_SOURCES = [
  'one', 'manual', 'participants', 'participants_per_facilitator', 'sessions',
  'facilitators', 'hours', 'facilitator_hours', 'days', 'person_days', 'nights',
  'kilometers', 'vehicle_kilometers',
] as const;
export const CATALOG_DESCRIPTION_REQUIREMENT_KINDS = ['product', 'addon'] as const;
export const CATALOG_ADDON_CLASSIFICATIONS = ['addon', 'variant', 'logistics', 'standard'] as const;
export const CATALOG_AGREEMENT_PERIODS = [...CATALOG_BILLING_PERIODS, 'one_time'] as const;
export const CATALOG_INCLUDED_SOURCES = ['one', ...CATALOG_TIER_SOURCES] as const;
export const CATALOG_LOGISTICS_SOURCES = ['manual', 'person_days', 'kilometers', 'vehicle_kilometers', 'nights'] as const;
export const CATALOG_MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export const CATALOG_LOGISTICS_PURPOSES = ['client_charge', 'personnel_reimbursement'] as const;

export const CATALOG_MAX_INTEGER = 2_147_483_647;
export const CATALOG_MAX_TEXT = 10_000;
export const CATALOG_MAX_SETTLEMENT_PARTY_NAME = 200;
export const CATALOG_MAX_DICTIONARY_NAME = 200;
export const CATALOG_MAX_PRICES = 200;
export const CATALOG_MAX_AMOUNT = 1_000_000_000_000;

export type CatalogVersion = typeof CATALOG_STATES[number];
export type CatalogBillingPeriod = typeof CATALOG_BILLING_PERIODS[number];
export type CatalogChargeMode = typeof CATALOG_CHARGE_MODES[number];
export type CatalogPriceStatus = typeof CATALOG_PRICE_STATUSES[number];
export type CatalogTierSource = typeof CATALOG_TIER_SOURCES[number];

type CatalogNamed = { name: string; position: number; archived: boolean };

export type CatalogCategory = {
  id: string;
  data: CatalogNamed & { taxDisplayMode: typeof CATALOG_TAX_MODES[number] };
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
  | ({ kind: 'addon' } & Exclude<CatalogDescriptionTarget, { scope: 'category' }>)
);

export type CatalogDescriptionDefinition = {
  id: string;
  data: CatalogNamed & { requirements: CatalogDescriptionRequirement[] };
};

export type CatalogVariantParameterKey = typeof CATALOG_VARIANT_PARAMETER_KEYS[number];
export type CatalogPriceParameters = {
  durationMinutes?: number;
  meetingCount?: number;
  frequency?: CatalogFrequency;
};

type CatalogPriceFields = {
  id: string;
  label: string | null;
  primary: boolean;
  billingPeriod: CatalogBillingPeriod | null;
  quantityRange: { source: CatalogTierSource; min: number; max: number | null } | null;
  status: CatalogPriceStatus;
  parameters: CatalogPriceParameters;
};

export type CatalogPriceEntry = CatalogPriceFields & (
  | { chargeMode: Exclude<CatalogChargeMode, 'reference'>; price: Price }
  | {
    chargeMode: 'reference';
    price: null;
    referenceCalculation: { sourceVariantId: string; method: 'per_meeting' };
    status: 'active';
    billingPeriod: 'session';
    primary: false;
    quantityRange: null;
    parameters: Record<string, never>;
  }
);

export type CatalogResolvedPriceEntry = CatalogPriceFields & { chargeMode: CatalogChargeMode; price: Price };

export type CatalogPriceVariant = Pick<CatalogPriceEntry, 'status' | 'chargeMode' | 'billingPeriod'> & {
  price: { type: PriceType; unit?: BillingUnit } | null;
};

export type CatalogPriceTier = {
  chargeMode: CatalogChargeMode;
  billingPeriod: CatalogBillingPeriod | null;
  tierSource: CatalogTierSource;
  tierMin: number | null;
  tierMax: number | null;
};

export type CatalogQuantityOption = {
  priceVariantId: string | null;
  quantitySource: typeof CATALOG_QUANTITY_SOURCES[number];
  integerOnly: boolean;
};

export type CatalogIncludedQuantity = {
  multiplier: number;
  maxUnits: number | null;
  priceVariantId: string | null;
  billingPeriod: typeof CATALOG_AGREEMENT_PERIODS[number];
};

export type CatalogMealBand = {
  minMinutes: number;
  maxMinutes: number | null;
  itemId: string;
  priceVariantId: string;
};

export type CatalogMealDeductions = Record<typeof CATALOG_MEALS[number], number>;
export type CatalogLogisticsPurpose = typeof CATALOG_LOGISTICS_PURPOSES[number];
export type CatalogLogisticsPolicy = {
  id: string;
  data: CatalogNamed & {
    purpose: CatalogLogisticsPurpose;
    mealBands: CatalogMealBand[];
    mealDeductions: CatalogMealDeductions;
  };
};

export type CatalogMealFacts = { travelMinutes: number } & Record<`${keyof CatalogMealDeductions}Provided`, boolean>;

export type CatalogMealRequest = {
  state: CatalogVersion; purpose: CatalogLogisticsPurpose; policyId: string; facts: CatalogMealFacts;
};

export type CatalogMealCalculation = {
  policy: CatalogLogisticsPolicy;
  band: CatalogMealBand;
  selectedVariant: CatalogPriceEntry & { price: FixedPrice; chargeMode: 'selected'; status: 'active' };
  facts: CatalogMealFacts;
  rate: number;
  deductionPercent: number;
  deductionAmount: number;
  payableAmount: number;
};

export type CatalogPolicy = {
  availability: typeof CATALOG_AVAILABILITIES[number];
  defaultSelected: boolean;
  quantitySource: typeof CATALOG_QUANTITY_SOURCES[number];
  includedQuantity: CatalogIncludedQuantity | null;
};

type CatalogItemFields = CatalogNamed & CatalogServiceSelections & {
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
    classification: typeof CATALOG_ADDON_CLASSIFICATIONS[number];
  };
};

export type CatalogItem = CatalogProduct | CatalogAddon;

export type CatalogOverrides = Partial<
  Pick<CatalogItemFields, 'name' | 'descriptions' | 'prices' | 'duration' | 'participants' | 'meetings'
    | 'facilitators' | 'settlementPartyIds'> & { addonPolicy: Partial<CatalogPolicy> }
>;

export type CatalogArchivedOverrides = Omit<CatalogOverrides, 'name' | 'addonPolicy'> & {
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

export type CatalogOrderScope = { kind: 'category' } | { kind: 'product'; categoryId: string };

export type CatalogEntryChange =
  | { kind: 'category'; entry: CatalogCategory }
  | { kind: 'product'; entry: CatalogProduct }
  | { kind: 'addon'; entry: CatalogAddon };

export type CatalogChange = CatalogEntryChange
  | { kind: 'rule'; entry: CatalogRule }
  | { kind: 'order'; scope: CatalogOrderScope; ids: readonly string[] }
  | { kind: 'settlementParties'; entries: CatalogSettlementParty[] }
  | { kind: 'servicePresets'; entries: CatalogServicePreset[] }
  | { kind: 'logisticsPolicies'; entries: CatalogLogisticsPolicy[]; tariffs: CatalogAddon[] }
  | { kind: 'descriptionDefinitions'; entries: CatalogDescriptionDefinition[] };

export type CatalogIssue = {
  kind: 'conflict' | 'relations' | 'forbidden' | 'invalid' | 'requiredDescription' | 'unavailable' | 'contract' | 'failed';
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

export type CatalogResolvedAddon = Omit<CatalogAddon, 'categoryId'> & CatalogResolvedItemFields & {
  categoryRuleId: string | null;
  productRuleId: string | null;
};

export type CatalogResolvedLogistics = CatalogResolvedAddon & { logisticsPurpose: CatalogLogisticsPurpose };
export type CatalogResolvedProduct = CatalogProduct & CatalogResolvedItemFields & { quantityOptions: CatalogQuantityOption[] };

export type CatalogContext = {
  revision: number;
  state: CatalogVersion;
  category: CatalogCategory;
  product: CatalogResolvedProduct | null;
  addons: CatalogResolvedAddon[];
  logistics: CatalogResolvedLogistics[];
  logisticsPolicies: CatalogLogisticsPolicy[];
};
