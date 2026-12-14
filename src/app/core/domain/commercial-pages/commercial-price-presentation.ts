import type { createCommercialPageI18n } from '../../translations/commercial-pages.i18n';
import type { createCommercialPricingI18n } from '../../translations/commercial-pricing.i18n';
import type { CatalogBillingPeriod, CatalogPolicy, CatalogPriceParameters } from '../../types/commercial-catalog';
import type { MaterializedPrice, MaterializedReference } from '../../types/commercial-materialized';
import type { CommercialPriceGroup } from '../../types/commercial-page-presentation';
import type { BillingUnit } from '../../types/price';
import type { DurationTranslations } from '../../types/duration-format';
import { formatDuration } from '../../utils/duration-format';
import { formatNumber, formatPluralNumber } from '../../utils/number-format';
import { isCatalogTier } from '../commercial-catalog/catalog-prices';
import { hasCommercialAmount, isIncludedPrice } from './commercial-product-fields';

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
  pricing: Pricing, duration: DurationTranslations, locale: string, durationInScope: boolean,
): string {
  if (entry.label) return entry.label;
  const { durationMinutes, meetingCount, frequency } = { ...defaults, ...entry.parameters };
  const parts: string[] = [];
  if (!durationInScope && durationMinutes && alternatives.some(other => other.durationMinutes !== durationMinutes)) {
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
  hours: 'hour', days: 'day', nights: 'night', kilometers: 'kilometer', vehicle_kilometers: 'kilometer', person_days: 'day',
};

function rateConditions(entry: MaterializedPrice, policy: CatalogPolicy | null, pricing: Pricing, locale: string): string {
  const { price, billingPeriod, quantityRange } = entry;
  const source = policy?.availability === 'paid' && price ? policy.quantitySource : null;
  const unit = unitOf(entry);
  const basis = source && sourceUnit[source];
  const unitCoversBasis = unit === basis || (unit === 'half_day' && basis === 'day') ||
    (unit === 'facilitator_hour' && (basis === 'hour' || basis === 'facilitator'));
  const parts: string[] = [];
  if (basis && !unitCoversBasis && source !== quantityRange?.source) {
    parts.push('/ ' + pricing.price().presentation.units[basis]);
  }
  if (source === 'person_days') parts.push(pricing.copy().perPerson);
  if (source === 'vehicle_kilometers') parts.push(pricing.copy().perVehicle);
  if (billingPeriod && billingPeriod !== unit && billingPeriod !== basis) {
    parts.push(periodLabel(billingPeriod, pricing, locale));
  }
  return parts.join(' ');
}

function includedUnits(
  count: number, unit: BillingUnit | null, source: CatalogPolicy['quantitySource'],
  pricing: Pricing, duration: DurationTranslations, locale: string,
): string {
  const { allowance } = pricing.copy();
  const number = formatNumber(count, locale);
  if (!unit || unit === sourceUnit[source] || (unit === 'participant' && source === 'participants_per_facilitator')) {
    return number;
  }
  switch (unit) {
    case 'session': return formatPluralNumber(count, allowance.sessionForms, locale);
    case 'hour': return formatPluralNumber(count, duration.hours, locale);
    case 'month':
    case 'day': return formatPluralNumber(count, pricing.commercial().periodForms[unit], locale);
    case 'piece': return number + ' ' + allowance.piece;
    default: return number + ' × ' + pricing.price().presentation.units[unit];
  }
}

function policyScope(
  group: CommercialPriceGroup, variant: MaterializedPrice | null,
  pricing: Pricing, duration: DurationTranslations, locale: string,
): string | null {
  const { policy, unitDurationMinutes } = group;
  if (!policy?.includedQuantity) return null;
  const { includedQuantity, quantitySource } = policy;
  const { multiplier, maxUnits, billingPeriod } = includedQuantity;

  const { allowance } = pricing.copy();
  const unit = variant ? unitOf(variant) : null;
  let quantity = includedUnits(multiplier, unit, quantitySource, pricing, duration, locale);
  if (quantitySource === 'participants' || quantitySource === 'facilitators' ||
      quantitySource === 'participants_per_facilitator') {
    quantity += ' ' + allowance[quantitySource];
  }
  const minutes = group.fieldKey === 'includedAddons' && unitDurationMinutes !== null
    ? unitDurationMinutes : variant?.parameters.durationMinutes ?? unitDurationMinutes;
  const time = minutes === null || (unit === 'hour' && minutes === 60) ? null : formatDuration(minutes, duration, locale);
  const timeAsUnit = !unit && quantitySource === 'one';
  if (time && timeAsUnit) quantity += ' × ' + time;

  const period = billingPeriod === 'one_time'
    ? pricing.values().oneTime.toLocaleLowerCase(locale) : periodLabel(billingPeriod, pricing, locale);
  const separatePeriod = billingPeriod === 'one_time' || billingPeriod === 'week' || billingPeriod === 'month';
  const parts = [separatePeriod ? quantity : quantity + ' ' + period];
  if (time && !timeAsUnit) parts.push(time);
  if (separatePeriod) parts.push(period);
  if (maxUnits !== null) {
    const limit = quantitySource === 'participants_per_facilitator' ? allowance.groupLimit : allowance.totalLimit;
    parts.push(limit.replace('{{count}}', formatNumber(maxUnits, locale)));
  }
  const scope = parts.join(', ');
  return group.fieldKey === 'includedAddons' ? scope : pricing.commercial().addonAvailability.included + ' - ' + scope;
}

export function commercialPricePresentation(
  group: CommercialPriceGroup, product: MaterializedReference, mixedTax: boolean,
  pricing: Pricing, page: ReturnType<typeof createCommercialPageI18n>, locale: string,
) {
  const { policy, entries } = group;
  const { duration } = page.productValues();
  const copy = pricing.copy();
  const availability = policy && policy.availability !== 'included' && (policy.availability !== 'paid' || !entries.length)
    ? pricing.commercial().addonAvailability[policy.availability] : null;
  const markReference = group.fieldKey === 'price' || entries.some(entry => entry.chargeMode !== 'reference');
  const referenceData = group.fieldKey === 'includedAddons' ? null : product.data;
  const defaults: CatalogPriceParameters = {
    durationMinutes: referenceData?.duration ?? undefined,
    meetingCount: referenceData?.meetings?.meetingCount ?? undefined,
    frequency: referenceData?.meetings?.frequency ?? undefined,
  };
  const alternatives = referenceData && referenceData.prices.length > 1
    ? referenceData.prices.map(({ parameters }) => ({ ...defaults, ...parameters }))
    : [defaults];

  const variants = entries.map(entry => {
    const { id, price, chargeMode, quantityRange } = entry;
    const includedHere = isIncludedPrice(group, entry);
    const label = variantLabel(entry, defaults, alternatives, pricing, duration, locale, includedHere);
    const terms: string[] = [];
    if (entry.status === 'planned') terms.push(pricing.priceStatuses().planned);
    const informational = chargeMode === 'reference' ? markReference : policy && policy.availability !== 'paid';
    if (!includedHere && price && informational) terms.push(copy.indicativeRate);
    if (quantityRange && isCatalogTier(chargeMode)) {
      const source = quantityRange.source === 'participants_per_facilitator'
        ? page.productFieldLabel('participants') : pricing.tierSources()[quantityRange.source];
      terms.push(source + ' ' + pricing.rangeLabel(quantityRange), copy.chargeModes[chargeMode]);
    } else if (policy?.availability === 'paid' && policy.quantitySource === 'participants_per_facilitator') {
      terms.push(page.productFieldLabel('participants'));
    }
    const conditions = includedHere ? '' : rateConditions(entry, policy, pricing, locale);
    const tax = mixedTax && hasCommercialAmount(group, entry) ? pricing.publicationTax()[product.taxDisplayMode] : null;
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
      id, label, price: includedHere ? null : price, terms: terms.join(' - '), conditions, tax, meals,
      scope: includedHere ? policyScope(group, entry, pricing, duration, locale) : null,
    };
  });
  return {
    id: group.id, name: group.name, availability, variants,
    scope: policy?.includedQuantity?.priceVariantId === null ? policyScope(group, null, pricing, duration, locale) : null,
  };
}
