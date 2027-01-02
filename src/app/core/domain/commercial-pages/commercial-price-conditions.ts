import type { createCommercialPricingI18n } from '../../translations/commercial-pricing.i18n';
import type {
  CatalogBillingPeriod,
  CatalogPolicy,
} from '../../types/commercial-catalog';
import type { MaterializedPrice } from '../../types/commercial-materialized';
import type { CommercialPriceGroup } from '../../types/commercial-page-presentation';
import type { BillingUnit } from '../../types/price';
import type { DurationTranslations } from '../../types/duration-format';
import { formatDuration } from '../../utils/duration-format';
import { formatNumber, formatPluralNumber } from '../../utils/number-format';

function periodLabel(
  period: CatalogBillingPeriod,
  pricing: ReturnType<typeof createCommercialPricingI18n>,
  locale: string,
): string {
  if (period === 'month' || period === 'week') {
    const values = pricing.values();
    return (
      period === 'month' ? values.monthly : values.weekly
    ).toLocaleLowerCase(locale);
  }
  const unit =
    period === 'semester' || period === 'year'
      ? pricing.billingPeriods()[period].toLocaleLowerCase(locale)
      : pricing.price().presentation.units[period];
  return '/ ' + unit;
}

function unitOf({ price }: MaterializedPrice) {
  return price && 'unit' in price ? price.unit : null;
}

const sourceUnit: Partial<
  Record<CatalogPolicy['quantitySource'], BillingUnit>
> = {
  participants: 'participant',
  facilitators: 'facilitator',
  sessions: 'session',
  facilitator_hours: 'facilitator_hour',
  hours: 'hour',
  days: 'day',
  nights: 'night',
  kilometers: 'kilometer',
  vehicle_kilometers: 'kilometer',
  person_days: 'day',
};

export function isGroupSizeSurcharge({
  fieldKey,
  policy,
  entries,
}: CommercialPriceGroup): boolean {
  return (
    fieldKey === 'price' &&
    policy?.availability === 'paid' &&
    policy.quantitySource === 'participants_per_facilitator' &&
    entries.length > 0 &&
    entries.every(
      ({ status, chargeMode, price, quantityRange, billingPeriod }) =>
        status === 'active' &&
        billingPeriod !== null &&
        billingPeriod === entries[0].billingPeriod &&
        quantityRange?.source === policy.quantitySource &&
        price?.type === 'fixed' &&
        (chargeMode === 'flat' ||
          (chargeMode === 'graduated' && price.unit === 'participant')),
    )
  );
}

export function commercialRateConditions(
  entry: MaterializedPrice,
  policy: CatalogPolicy | null,
  surcharge: boolean,
  pricing: ReturnType<typeof createCommercialPricingI18n>,
  locale: string,
): string {
  const { price, billingPeriod, quantityRange } = entry;
  const unit = unitOf(entry);
  const parts: string[] = [];
  if (surcharge) {
    const { perGroup, perMarginalPerson } = pricing.copy();
    const flat = entry.chargeMode === 'flat';
    const separateUnit = flat && unit !== billingPeriod ? unit : null;
    if (flat) {
      parts.push(perGroup);
    } else if (
      quantityRange &&
      quantityRange.max !== null &&
      quantityRange.max > quantityRange.min
    ) {
      parts.push(perMarginalPerson);
    }
    if (separateUnit)
      parts.push('/ ' + pricing.price().presentation.units[separateUnit]);
    if (billingPeriod && (billingPeriod !== 'event' || separateUnit)) {
      parts.push(periodLabel(billingPeriod, pricing, locale));
    }
    return parts.join(' ');
  }
  const source =
    policy?.availability === 'paid' && price ? policy.quantitySource : null;
  const basis = source && sourceUnit[source];
  const unitCoversBasis =
    unit === basis ||
    (unit === 'half_day' && basis === 'day') ||
    (unit === 'facilitator_hour' &&
      (basis === 'hour' || basis === 'facilitator'));
  if (
    entry.chargeMode === 'flat' &&
    quantityRange &&
    quantityRange.source !== 'facilitators'
  ) {
    parts.push('/ ' + pricing.price().presentation.units.group);
  }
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
  count: number,
  unit: BillingUnit | null,
  source: CatalogPolicy['quantitySource'],
  pricing: ReturnType<typeof createCommercialPricingI18n>,
  duration: DurationTranslations,
  locale: string,
): string {
  const { allowance } = pricing.copy();
  const number = formatNumber(count, locale);
  if (
    !unit ||
    unit === sourceUnit[source] ||
    (unit === 'participant' && source === 'participants_per_facilitator')
  ) {
    return number;
  }
  switch (unit) {
    case 'session':
      return formatPluralNumber(count, allowance.sessionForms, locale);
    case 'hour':
      return formatPluralNumber(count, duration.hours, locale);
    case 'month':
    case 'day':
      return formatPluralNumber(
        count,
        pricing.commercial().periodForms[unit],
        locale,
      );
    case 'piece':
      return number + ' ' + allowance.piece;
    default:
      return number + ' × ' + pricing.price().presentation.units[unit];
  }
}

export function commercialIncludedScope(
  group: CommercialPriceGroup,
  variant: MaterializedPrice | null,
  pricing: ReturnType<typeof createCommercialPricingI18n>,
  duration: DurationTranslations,
  locale: string,
): string | null {
  const { policy, unitDurationMinutes } = group;
  if (!policy?.includedQuantity) return null;
  const { includedQuantity, quantitySource } = policy;
  const { multiplier, maxUnits, billingPeriod } = includedQuantity;

  const { allowance } = pricing.copy();
  const unit = variant ? unitOf(variant) : null;
  let quantity = includedUnits(
    multiplier,
    unit,
    quantitySource,
    pricing,
    duration,
    locale,
  );
  if (
    quantitySource === 'participants' ||
    quantitySource === 'facilitators' ||
    quantitySource === 'participants_per_facilitator'
  ) {
    quantity += ' ' + allowance[quantitySource];
  }
  const minutes =
    group.fieldKey === 'includedAddons' && unitDurationMinutes !== null
      ? unitDurationMinutes
      : (variant?.parameters.durationMinutes ?? unitDurationMinutes);
  const time =
    minutes === null || (unit === 'hour' && minutes === 60)
      ? null
      : formatDuration(minutes, duration, locale);
  const timeAsUnit = !unit && quantitySource === 'one';
  if (time && timeAsUnit) quantity += ' × ' + time;

  const period =
    billingPeriod === 'one_time'
      ? pricing.values().oneTime.toLocaleLowerCase(locale)
      : periodLabel(billingPeriod, pricing, locale);
  const separatePeriod =
    billingPeriod === 'one_time' ||
    billingPeriod === 'week' ||
    billingPeriod === 'month';
  const parts = [separatePeriod ? quantity : quantity + ' ' + period];
  if (time && !timeAsUnit) parts.push(time);
  if (separatePeriod) parts.push(period);
  if (maxUnits !== null) {
    const limit =
      quantitySource === 'participants_per_facilitator'
        ? allowance.groupLimit
        : allowance.totalLimit;
    parts.push(limit.replace('{{count}}', formatNumber(maxUnits, locale)));
  }
  const scope = parts.join(', ');
  return group.fieldKey === 'includedAddons'
    ? scope
    : pricing.commercial().addonAvailability.included + ' - ' + scope;
}
