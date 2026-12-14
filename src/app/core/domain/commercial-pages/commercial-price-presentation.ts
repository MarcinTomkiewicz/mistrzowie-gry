import type { createCommercialPricingI18n } from '../../translations/commercial-pricing.i18n';
import type { CatalogBillingPeriod, CatalogPolicy, CatalogPriceParameters } from '../../types/commercial-catalog';
import type { MaterializedPrice, MaterializedReference } from '../../types/commercial-materialized';
import type { CommercialPriceGroup } from '../../types/commercial-page-presentation';
import type { BillingUnit } from '../../types/price';
import type { DurationTranslations } from '../../types/duration-format';
import { formatDuration } from '../../utils/duration-format';
import { formatNumber, formatPluralNumber } from '../../utils/number-format';
import { isCatalogTier } from '../commercial-catalog/catalog-prices';
import { hasCommercialAmount } from './commercial-product-fields';

type Pricing = ReturnType<typeof createCommercialPricingI18n>;

function periodLabel(period: CatalogBillingPeriod, pricing: Pricing, locale: string): string {
  if (period === 'month' || period === 'week') {
    const values = pricing.values();
    return (period === 'month' ? values.monthly : values.weekly).toLocaleLowerCase(locale);
  }
  const unit = period === 'semester' || period === 'year'
    ? pricing.billingPeriods()[period].toLocaleLowerCase(locale)
    : pricing.price().presentation.units[period];
  return '/ ' + unit;
}

function unitOf({ price }: MaterializedPrice) {
  return price && 'unit' in price ? price.unit : null;
}

function variantLabel(
  entry: MaterializedPrice, defaults: CatalogPriceParameters, alternatives: readonly CatalogPriceParameters[],
  pricing: Pricing, duration: DurationTranslations, locale: string,
): string {
  if (entry.label) return entry.label;
  const { durationMinutes, meetingCount, frequency } = { ...defaults, ...entry.parameters };
  const parts: string[] = [];
  if (durationMinutes && alternatives.some(other => other.durationMinutes !== durationMinutes)) {
    parts.push(formatDuration(durationMinutes, duration, locale));
  }
  if (frequency && alternatives.some(other => other.frequency?.count !== frequency.count ||
      other.frequency.interval !== frequency.interval || other.frequency.unit !== frequency.unit)) {
    parts.push(pricing.frequencyLabel(frequency));
  }
  if (meetingCount && alternatives.some(other => other.meetingCount !== meetingCount)) {
    parts.push(formatPluralNumber(meetingCount, pricing.commercial().meetingForms, locale));
  }
  return parts.join(', ');
}

const sourceUnit: Partial<Record<CatalogPolicy['quantitySource'], BillingUnit>> = {
  participants: 'participant', facilitators: 'facilitator', sessions: 'session', facilitator_hours: 'facilitator_hour',
  hours: 'hour', days: 'day', nights: 'night', kilometers: 'kilometer',
};

function policyScope(
  { policy, entries, unitDurationMinutes }: CommercialPriceGroup,
  pricing: Pricing, duration: DurationTranslations, locale: string,
): string | null {
  if (!policy) return null;
  const { includedQuantity, quantitySource } = policy;
  if (!includedQuantity) {
    if (policy.availability !== 'paid' || quantitySource === 'one') return null;
    const shown = entries.length && entries.every(entry =>
      entry.quantityRange?.source === quantitySource || sourceUnit[quantitySource] === unitOf(entry),
    );
    return shown ? null : pricing.quantitySources()[quantitySource];
  }

  const { multiplier, maxUnits, billingPeriod } = includedQuantity;
  const copy = pricing.copy();
  const limit = quantitySource === 'participants_per_facilitator' ? copy.groupMax : copy.maxUnits;
  const count = formatNumber(multiplier, locale);
  const { units } = pricing.price().presentation;
  const unitDuration = unitDurationMinutes && formatDuration(unitDurationMinutes, duration, locale);
  const period = billingPeriod === 'one_time'
    ? pricing.values().oneTime.toLocaleLowerCase(locale) : periodLabel(billingPeriod, pricing, locale);
  let quantity: string;
  switch (quantitySource) {
    case 'one': quantity = unitDuration ? count + ' × ' + unitDuration : count + '×'; break;
    case 'participants': quantity = count + ' / ' + units.participant; break;
    case 'facilitators': quantity = count + ' / ' + units.facilitator; break;
    default: quantity = count + ' × ' + pricing.quantitySources()[quantitySource];
  }

  const parts = [quantity + ' ' + period];
  if (quantitySource !== 'one' && unitDuration) parts.push(copy.unitDuration + ': ' + unitDuration);
  parts.push(maxUnits === null ? copy.openTier : limit + ': ' + formatNumber(maxUnits, locale));
  return parts.join(' - ');
}

export function commercialPricePresentation(
  group: CommercialPriceGroup, product: MaterializedReference, mixedTax: boolean,
  pricing: Pricing, duration: DurationTranslations, locale: string,
) {
  const { policy, entries } = group;
  const copy = pricing.copy();
  const availability = policy && pricing.commercial().addonAvailability[policy.availability];
  const included = policy?.includedQuantity;
  const scope = policyScope(group, pricing, duration, locale);
  const scopeVariantId = included?.priceVariantId ?? null;
  const referenceData = group.name === null ? product.data : null;
  const defaults: CatalogPriceParameters = {
    durationMinutes: referenceData?.duration ?? undefined,
    meetingCount: referenceData?.meetings?.meetingCount ?? undefined,
    frequency: referenceData?.meetings?.frequency ?? undefined,
  };
  const alternatives = referenceData && referenceData.prices.length > 1
    ? referenceData.prices.map(({ parameters }) => ({ ...defaults, ...parameters }))
    : [defaults];

  const variants = entries.map(entry => {
    const { id, price, billingPeriod, chargeMode, quantityRange } = entry;
    const terms: string[] = [];
    if (entry.status === 'planned') terms.push(pricing.priceStatuses().planned);
    if (chargeMode === 'reference') terms.push(copy.chargeModes.reference);
    else if (policy && policy.availability !== 'paid') terms.push(copy.informationalRate);
    if (quantityRange && isCatalogTier(chargeMode)) {
      terms.push(pricing.tierSources()[quantityRange.source] + ' ' + pricing.rangeLabel(quantityRange));
      terms.push(copy.chargeModes[chargeMode]);
    }
    const label = variantLabel(entry, defaults, alternatives, pricing, duration, locale);
    const includedHere = scopeVariantId === id;
    const samePeriod = billingPeriod === unitOf(entry) || (includedHere && billingPeriod === included?.billingPeriod);
    const period = billingPeriod && !samePeriod ? periodLabel(billingPeriod, pricing, locale) : null;
    const tax = mixedTax && hasCommercialAmount(entry) ? pricing.publicationTax()[product.taxDisplayMode] : null;
    const meals = group.mealPolicies?.flatMap(meal => {
      const bands = meal.mealBands.filter(band => band.itemId === product.catalogId && band.priceVariantId === id);
      if (!bands.length) return [];
      const ranges = bands.map(({ minMinutes, maxMinutes }) => {
        const min = formatDuration(minMinutes, duration, locale);
        if (minMinutes === maxMinutes) return min;
        return maxMinutes === null ? pricing.labels().fromLowercase + ' ' + min
          : min + ' - ' + formatDuration(maxMinutes, duration, locale);
      });
      return [{ meal, ranges: ranges.join(', ') }];
    });
    return {
      id, price, label, scope: includedHere ? scope : null, terms: terms.join(' - '), period, tax, meals,
    };
  });
  return { id: group.id, name: group.name, availability, scope: scopeVariantId === null ? scope : null, variants };
}
