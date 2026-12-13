import {
  CATALOG_CHARGE_MODES, CATALOG_INCLUDED_SOURCES, CATALOG_LOGISTICS_SOURCES, CATALOG_QUANTITY_SOURCES, CATALOG_TIER_MODES,
  type CatalogAddon, type CatalogChargeMode, type CatalogIncludedQuantity, type CatalogItem, type CatalogMealCalculation,
  type CatalogPolicy, type CatalogPriceEntry, type CatalogPriceTier, type CatalogPriceVariant, type CatalogTierSource,
  type CatalogVariantParameterKey,
} from '../../types/commercial-catalog';

const LOGISTICS_CHARGE_MODES = CATALOG_CHARGE_MODES.filter((mode) => mode !== 'reference');

export function catalogChargeModes(classification: CatalogItem['data']['classification'] | null): readonly CatalogChargeMode[] {
  return classification === 'logistics' ? LOGISTICS_CHARGE_MODES : CATALOG_CHARGE_MODES;
}

export function catalogQuantitySources(
  classification: CatalogAddon['data']['classification'], availability: CatalogPolicy['availability'],
): readonly CatalogPolicy['quantitySource'][] {
  if (classification === 'logistics') return CATALOG_LOGISTICS_SOURCES;
  return availability === 'included' ? CATALOG_INCLUDED_SOURCES : CATALOG_QUANTITY_SOURCES;
}

export function isCatalogTier(mode: CatalogChargeMode): mode is typeof CATALOG_TIER_MODES[number] {
  return CATALOG_TIER_MODES.some((tier) => tier === mode);
}

export function tierUnit(source: CatalogTierSource): 'facilitator' | 'participant' {
  return source === 'facilitators' ? 'facilitator' : 'participant';
}

export function isReferenceSource({ chargeMode, status, billingPeriod, price }: CatalogPriceVariant): boolean {
  return chargeMode === 'selected' && status === 'active' && price?.type === 'fixed' &&
    (billingPeriod === 'package' || billingPeriod === 'month') && price.unit === billingPeriod;
}

export function isIncludedVariant({ chargeMode, status, price }: CatalogPriceVariant): boolean {
  return chargeMode === 'selected' && status === 'active' && price !== null && price.type !== 'percentage';
}

export function matchesIncludedVariant(
  classification: CatalogAddon['data']['classification'], prices: readonly (CatalogPriceVariant & { id: string })[],
  priceVariantId: string | null, billingPeriod: CatalogIncludedQuantity['billingPeriod'] | null,
): boolean {
  if (priceVariantId === null) return classification === 'standard' && prices.length === 0;
  return prices.some((variant) => variant.id === priceVariantId && isIncludedVariant(variant) &&
    (variant.billingPeriod === null || variant.billingPeriod === billingPeriod));
}

export function isMealTariffPolicy(policy: CatalogPolicy): boolean {
  return policy.availability === 'paid' && policy.quantitySource === 'person_days';
}

export function isActiveMealTariff(
  { classification, archived, addonPolicy, prices }: CatalogAddon['data'], priceVariantId: string,
): boolean {
  if (archived || classification !== 'logistics' || !isMealTariffPolicy(addonPolicy)) return false;
  const variant = prices.find(({ id }) => id === priceVariantId);
  return !!variant && isMealPriceVariant(variant);
}

export function isMealPriceVariant(variant: CatalogPriceEntry): variant is CatalogMealCalculation['selectedVariant'] {
  const { chargeMode, status, billingPeriod, price, parameters } = variant;
  return chargeMode === 'selected' && status === 'active' && price?.type === 'fixed' &&
    price.currency === 'PLN' && !Object.keys(parameters).length &&
    (price.unit === 'day' || price.unit === 'half_day') && (billingPeriod === null || billingPeriod === 'day');
}

export function allowsCatalogParameters(
  keys: readonly CatalogVariantParameterKey[], prices: readonly Pick<CatalogPriceEntry, 'parameters'>[],
): boolean {
  return prices.every(({ parameters }) => Object.keys(parameters).every((key) => keys.some((allowed) => allowed === key)));
}

export function validCatalogTierSequence(values: CatalogPriceTier[]): boolean {
  const tiers = values.filter(({ chargeMode }) => isCatalogTier(chargeMode))
    .sort((a, b) => (a.tierMin ?? 0) - (b.tierMin ?? 0));
  const first = tiers[0];
  if (!first) return true;

  return first.tierMin === 1 && tiers.at(-1)?.tierMax === null &&
    values.every(({ chargeMode }) => chargeMode !== 'selected') &&
    tiers.every((tier, index) => {
      const previous = tiers[index - 1];
      return tier.tierSource === first.tierSource && tier.billingPeriod === first.billingPeriod &&
        (tier.chargeMode === 'volume') === (first.chargeMode === 'volume') &&
        (!previous || (previous.tierMax !== null && tier.tierMin === previous.tierMax + 1));
    });
}
