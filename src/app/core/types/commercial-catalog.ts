import { BILLING_UNITS, PERCENTAGE_BASES } from '../configs/price.config';
import type { CommercialTaxDisplayMode } from './commercial-page';
import type {
  CatalogFrequency, CatalogParameterRange, CatalogResolvedParameters, CatalogServicePreset, CatalogServiceSelections,
} from './catalog-service-parameters';
import type { Price } from './price';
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
export const CATALOG_NUMERIC_PRICE_PARAMETERS = [
  'durationMinutes', 'meetingCount', 'minTravelMinutes',
] as const;
export const CATALOG_TIER_SOURCES = ['facilitators', 'participants', 'participants_per_facilitator'] as const;
export const CATALOG_AVAILABILITIES = ['paid', 'included', 'unavailable', 'client_provided'] as const;
export const CATALOG_QUANTITY_SOURCES = [
  'one', 'manual', 'participants', 'participants_per_facilitator', 'sessions',
  'facilitators', 'hours', 'facilitator_hours', 'days', 'person_days', 'nights',
  'kilometers', 'vehicle_kilometers',
] as const;
export const CATALOG_ADDON_CLASSIFICATIONS = ['addon', 'variant', 'logistics', 'standard'] as const;

export const CATALOG_MAX_INTEGER = 2_147_483_647;
export const CATALOG_MAX_TEXT = 10_000;
export const CATALOG_MAX_SETTLEMENT_PARTY_NAME = 200;
export const CATALOG_MAX_DESCRIPTION_NAME = 200;
export const CATALOG_MAX_PRICES = 200;
export const CATALOG_MAX_AMOUNT = 1_000_000_000_000;

export type CatalogVersion = typeof CATALOG_STATES[number];
export type CatalogBillingPeriod = typeof CATALOG_BILLING_PERIODS[number];
export type CatalogChargeMode = typeof CATALOG_CHARGE_MODES[number];
export type CatalogPriceStatus = typeof CATALOG_PRICE_STATUSES[number];
export type CatalogTierSource = typeof CATALOG_TIER_SOURCES[number];

export type CatalogCategory = {
  id: string;
  data: {
    name: string;
    position: number;
    archived: boolean;
    taxDisplayMode: typeof CATALOG_TAX_MODES[number];
  };
};

export type CatalogSettlementParty = {
  id: string;
  data: {
    name: string;
    position: number;
    archived: boolean;
  };
};

export type CatalogSettlementPartyReference = { id: string; name: string };

export type CatalogDescription = {
  id: string;
  name: string;
  content: { sections: [RichContentSection & { title?: never }] };
  archived: boolean;
};

export type CatalogPriceParameters = {
  durationMinutes?: number;
  meetingCount?: number;
  frequency?: CatalogFrequency;
  minTravelMinutes?: number;
  maxTravelMinutes?: number | null;
};

export type CatalogPriceEntry = {
  id: string;
  price: Price;
  label: string | null;
  primary: boolean;
  billingPeriod: CatalogBillingPeriod | null;
  quantityRange: { source: CatalogTierSource; min: number; max: number | null } | null;
  chargeMode: CatalogChargeMode;
  status: CatalogPriceStatus;
  parameters: CatalogPriceParameters;
};

export type CatalogPolicy = {
  availability: typeof CATALOG_AVAILABILITIES[number];
  defaultSelected: boolean;
  quantitySource: typeof CATALOG_QUANTITY_SOURCES[number];
  includedLimit: number | null;
};

type CatalogItemFields = CatalogServiceSelections & {
  name: string;
  descriptions: CatalogDescription[];
  prices: CatalogPriceEntry[];
  position: number;
  archived: boolean;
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
  Omit<CatalogItemFields, 'position' | 'archived'> & { addonPolicy: Partial<CatalogPolicy> }
>;

export type CatalogRule = {
  id: string;
  categoryId: string | null;
  productId: string | null;
  addonId: string;
  data:
    | { archived: false; overrides: CatalogOverrides }
    | {
      archived: true;
      overrides: Readonly<Record<string, unknown>> &
        Pick<CatalogOverrides, keyof CatalogServiceSelections | 'facilitators' | 'settlementPartyIds' | 'descriptions' | 'prices' | 'addonPolicy'>;
    };
};

export type CatalogDocument = {
  categories: CatalogCategory[];
  items: CatalogItem[];
  rules: CatalogRule[];
  settlementParties: CatalogSettlementParty[];
  servicePresets: CatalogServicePreset[];
};

export type CatalogOrderScope = { kind: 'category' } | { kind: 'product'; categoryId: string };

export type CatalogEntryChange =
  | { kind: 'category'; entry: CatalogCategory }
  | { kind: 'product'; entry: CatalogProduct }
  | { kind: 'addon'; entry: CatalogAddon };

export type CatalogChange = CatalogEntryChange
  | { kind: 'order'; scope: CatalogOrderScope; ids: readonly string[] }
  | { kind: 'settlementParties'; entries: CatalogSettlementParty[] }
  | { kind: 'servicePresets'; entries: CatalogServicePreset[] };

export type CatalogIssue = {
  kind: 'conflict' | 'relations' | 'forbidden' | 'invalid' | 'unavailable' | 'contract' | 'failed';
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
  settlementParties: CatalogSettlementPartyReference[];
  resolvedParameters: CatalogResolvedParameters;
};

export type CatalogContext = {
  revision: number;
  state: CatalogVersion;
  category: CatalogCategory;
  product: (CatalogProduct & CatalogResolvedItemFields) | null;
  addons: (Omit<CatalogAddon, 'categoryId'> & CatalogResolvedItemFields & {
    categoryRuleId: string | null;
    productRuleId: string | null;
  })[];
};
