import { BILLING_UNITS, PERCENTAGE_BASES } from '../configs/price.config.ts';
import type { CatalogFrequency } from './catalog-service-parameters.ts';
import type { BillingUnit, Price, PriceType } from './price.ts';

export const CATALOG_BILLING_PERIODS = [
  'session',
  'day',
  'week',
  'month',
  'semester',
  'package',
  'event',
  'year',
] as const;
export const CATALOG_TIER_MODES = ['volume', 'graduated', 'flat'] as const;
export const CATALOG_CHARGE_MODES = [
  'selected',
  'reference',
  ...CATALOG_TIER_MODES,
] as const;
export const CATALOG_PRICE_STATUSES = ['active', 'planned'] as const;
export const CATALOG_PRICE_UNITS = [
  ...BILLING_UNITS.filter((unit) => unit !== 'table' && unit !== 'table_hour'),
  'facilitator_hour',
] as const;
export const CATALOG_PRICE_PERCENTAGE_BASES = PERCENTAGE_BASES.filter(
  (basis) => basis !== 'table',
);
export const CATALOG_NUMERIC_PRICE_PARAMETERS = [
  'durationMinutes',
  'meetingCount',
] as const;
export const CATALOG_VARIANT_PARAMETER_KEYS = [
  ...CATALOG_NUMERIC_PRICE_PARAMETERS,
  'frequency',
] as const;
export const CATALOG_TIER_SOURCES = [
  'facilitators',
  'participants',
  'participants_per_facilitator',
] as const;
export const CATALOG_AVAILABILITIES = [
  'paid',
  'included',
  'unavailable',
  'client_provided',
] as const;
export const CATALOG_QUANTITY_SOURCES = [
  'one',
  'manual',
  'participants',
  'participants_per_facilitator',
  'sessions',
  'facilitators',
  'hours',
  'facilitator_hours',
  'days',
  'person_days',
  'nights',
  'kilometers',
  'vehicle_kilometers',
] as const;
export const CATALOG_AGREEMENT_PERIODS = [
  ...CATALOG_BILLING_PERIODS,
  'one_time',
] as const;
export const CATALOG_INCLUDED_SOURCES = [
  'one',
  ...CATALOG_TIER_SOURCES,
] as const;
export const CATALOG_LOGISTICS_SOURCES = [
  'manual',
  'person_days',
  'kilometers',
  'vehicle_kilometers',
  'nights',
] as const;
export const CATALOG_MAX_PRICES = 200;
export const CATALOG_MAX_AMOUNT = 1_000_000_000_000;

export type CatalogBillingPeriod = (typeof CATALOG_BILLING_PERIODS)[number];
export type CatalogChargeMode = (typeof CATALOG_CHARGE_MODES)[number];
export type CatalogPriceStatus = (typeof CATALOG_PRICE_STATUSES)[number];
export type CatalogTierSource = (typeof CATALOG_TIER_SOURCES)[number];
export type CatalogVariantParameterKey =
  (typeof CATALOG_VARIANT_PARAMETER_KEYS)[number];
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
  quantityRange: {
    source: CatalogTierSource;
    min: number;
    max: number | null;
  } | null;
  status: CatalogPriceStatus;
  parameters: CatalogPriceParameters;
};

export type CatalogPriceEntry = CatalogPriceFields &
  (
    | { chargeMode: Exclude<CatalogChargeMode, 'reference'>; price: Price }
    | {
        chargeMode: 'reference';
        price: null;
        referenceCalculation: {
          sourceVariantId: string;
          method: 'per_meeting';
        };
        status: 'active';
        billingPeriod: 'session';
        primary: false;
        quantityRange: null;
        parameters: Record<string, never>;
      }
  );

export type CatalogResolvedPriceEntry = CatalogPriceFields & {
  chargeMode: CatalogChargeMode;
  price: Price;
};

export type CatalogPriceVariant = Pick<
  CatalogPriceEntry,
  'status' | 'chargeMode' | 'billingPeriod'
> & {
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
  quantitySource: (typeof CATALOG_QUANTITY_SOURCES)[number];
  integerOnly: boolean;
};

export type CatalogIncludedQuantity = {
  multiplier: number;
  maxUnits: number | null;
  priceVariantId: string | null;
  billingPeriod: (typeof CATALOG_AGREEMENT_PERIODS)[number];
};

export type CatalogPolicy = {
  availability: (typeof CATALOG_AVAILABILITIES)[number];
  defaultSelected: boolean;
  quantitySource: (typeof CATALOG_QUANTITY_SOURCES)[number];
  includedQuantity: CatalogIncludedQuantity | null;
};
