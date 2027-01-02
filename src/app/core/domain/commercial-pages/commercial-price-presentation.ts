import type { createCommercialPageI18n } from '../../translations/commercial-pages.i18n';
import type { createCommercialPricingI18n } from '../../translations/commercial-pricing.i18n';
import type { CatalogPriceParameters } from '../../types/commercial-catalog';
import type {
  MaterializedPrice,
  MaterializedReference,
} from '../../types/commercial-materialized';
import type { CommercialPriceGroup } from '../../types/commercial-page-presentation';
import type { DurationTranslations } from '../../types/duration-format';
import { formatDuration } from '../../utils/duration-format';
import { formatNumber, formatPluralNumber } from '../../utils/number-format';
import { isCatalogTier } from '../commercial-catalog/catalog-prices';
import {
  commercialIncludedScope,
  commercialRateConditions,
  isGroupSizeSurcharge,
} from './commercial-price-conditions';
import {
  hasCommercialAmount,
  isIncludedPrice,
} from './commercial-product-fields';

function variantLabel(
  entry: MaterializedPrice,
  defaults: CatalogPriceParameters,
  alternatives: readonly CatalogPriceParameters[],
  pricing: ReturnType<typeof createCommercialPricingI18n>,
  duration: DurationTranslations,
  locale: string,
  durationInScope: boolean,
  sharedBilling: boolean,
): string {
  const { durationMinutes, meetingCount, frequency } = {
    ...defaults,
    ...entry.parameters,
  };
  const parts: string[] = [];
  if (sharedBilling && durationMinutes && frequency?.interval === 1) {
    const count = formatNumber(frequency.count, locale);
    if (entry.label) {
      const time = formatDuration(durationMinutes, duration, locale);
      const prefix = time + ', ' + count + ' ';
      // Only a label repeating the structured schedule can be replaced. Preserve custom qualifiers.
      const weeklyLabel =
        frequency.unit === 'week' &&
        entry.label.startsWith(prefix) &&
        /^razy? w tygodniu$/.test(entry.label.slice(prefix.length));
      if (
        !weeklyLabel &&
        entry.label !== time + ', ' + pricing.frequencyLabel(frequency)
      ) {
        return entry.label;
      }
    }
    const { hoursShort, minutesShort } = pricing.minutes();
    const length =
      durationMinutes % 60 === 0
        ? formatNumber(durationMinutes / 60, locale) + ' ' + hoursShort
        : formatNumber(durationMinutes, locale) + ' ' + minutesShort;
    const cadence =
      frequency.unit === 'week'
        ? pricing.values().weekly
        : pricing.values().monthly;
    parts.push(
      count + ' × ' + length + ' ' + cadence.toLocaleLowerCase(locale),
    );
  } else {
    if (entry.label) return entry.label;
    if (
      !durationInScope &&
      durationMinutes &&
      alternatives.some((other) => other.durationMinutes !== durationMinutes)
    ) {
      parts.push(formatDuration(durationMinutes, duration, locale));
    }
    if (
      frequency &&
      alternatives.some(
        (other) =>
          other.frequency?.count !== frequency.count ||
          other.frequency.interval !== frequency.interval ||
          other.frequency.unit !== frequency.unit,
      )
    ) {
      parts.push(pricing.frequencyLabel(frequency));
    }
  }
  if (
    meetingCount &&
    alternatives.some((other) => other.meetingCount !== meetingCount)
  ) {
    parts.push(
      formatPluralNumber(
        meetingCount,
        pricing.commercial().meetingForms,
        locale,
      ),
    );
  }
  return parts.join(', ');
}

function namesQuantityTier(
  label: string,
  range: NonNullable<MaterializedPrice['quantityRange']>,
  formatted: string,
  subject: string,
): boolean {
  if (!label) return false;
  const text = label
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/(\d)\s*[-–—]\s*(?=\d)/g, '$1-');
  const bounds = formatted.toLowerCase();
  if (text === subject.toLowerCase() + ' ' + bounds) return true;

  const units =
    range.source === 'facilitators'
      ? ['prowadzący', 'prowadzących']
      : ['osoba', 'osoby', 'osób', 'uczestnik', 'uczestnicy', 'uczestników'];
  return units.some(
    (unit) =>
      text === bounds + ' ' + unit ||
      (range.min === range.max && text === bounds + '. ' + unit) ||
      (range.max === null && text === range.min + '+ ' + unit),
  );
}

export function commercialPricePresentation(
  group: CommercialPriceGroup,
  product: MaterializedReference,
  mixedTax: boolean,
  pricing: ReturnType<typeof createCommercialPricingI18n>,
  page: ReturnType<typeof createCommercialPageI18n>,
  locale: string,
  nameVisible: boolean,
) {
  const { policy, entries } = group;
  const surcharge = product.kind === 'addon' && isGroupSizeSurcharge(group);
  const { duration } = page.productValues();
  const copy = pricing.copy();
  const availability =
    policy &&
    policy.availability !== 'included' &&
    (policy.availability !== 'paid' || !entries.length)
      ? pricing.commercial().addonAvailability[policy.availability]
      : null;
  const markReference =
    group.fieldKey === 'price' ||
    entries.some((entry) => entry.chargeMode !== 'reference');
  const referenceData =
    group.fieldKey === 'includedAddons' ? null : product.data;
  const defaults: CatalogPriceParameters = {
    durationMinutes: referenceData?.duration ?? undefined,
    meetingCount: referenceData?.meetings?.meetingCount ?? undefined,
    frequency: referenceData?.meetings?.frequency ?? undefined,
  };
  const alternatives =
    referenceData && referenceData.prices.length > 1
      ? referenceData.prices.map(({ parameters }) => ({
          ...defaults,
          ...parameters,
        }))
      : [defaults];
  const billing =
    !policy &&
    (group.fieldKey === 'primaryPrices' ||
      group.fieldKey === 'variantPrices') &&
    entries.length &&
    entries.every(
      ({ price, chargeMode, billingPeriod }) =>
        chargeMode === 'selected' &&
        billingPeriod === 'month' &&
        price?.type === 'fixed' &&
        price.unit === 'participant',
    )
      ? copy.allowance.participants +
        ' / ' +
        pricing.price().presentation.units.month
      : null;

  const variants = entries.map((entry) => {
    const { id, price, chargeMode, quantityRange } = entry;
    const includedHere = isIncludedPrice(group, entry);
    const selectedName =
      nameVisible && referenceData && product.priceVariantId === id
        ? product.presentationName
        : '';
    const named =
      !!entry.label &&
      (selectedName === entry.label ||
        selectedName.endsWith(' ' + entry.label));
    let label = named
      ? ''
      : variantLabel(
          entry,
          defaults,
          alternatives,
          pricing,
          duration,
          locale,
          includedHere,
          billing !== null,
        );
    let incremental = false;
    const terms: string[] = [];
    if (entry.status === 'planned') terms.push(pricing.priceStatuses().planned);
    const informational =
      chargeMode === 'reference'
        ? markReference
        : policy && policy.availability !== 'paid';
    if (!includedHere && price && informational)
      terms.push(copy.indicativeRate);
    if (quantityRange && isCatalogTier(chargeMode)) {
      const range = pricing.rangeLabel(quantityRange);
      const source = pricing.tierSources()[quantityRange.source];
      const tierName = named && entry.label ? entry.label : selectedName;
      const inName = namesQuantityTier(tierName, quantityRange, range, source);
      const inLabel = namesQuantityTier(label, quantityRange, range, source);
      if (surcharge && chargeMode === 'graduated') {
        const marginal = pricing.marginalPersonLabel(quantityRange);
        if (!label || inLabel) {
          label = tierName === marginal ? '' : marginal;
        } else if (label !== marginal && tierName !== marginal) {
          terms.push(marginal);
        }
      } else if (!inName && !inLabel) {
        terms.push(source + ' ' + range);
      } else if (
        !surcharge &&
        quantityRange.source === 'participants_per_facilitator' &&
        !selectedName.includes(source) &&
        !label.includes(source)
      ) {
        terms.push(source);
      }
      incremental =
        surcharge ||
        (!inName && chargeMode === 'graduated' && quantityRange.min > 1);
    } else if (
      policy?.availability === 'paid' &&
      policy.quantitySource === 'participants_per_facilitator'
    ) {
      terms.push(page.productFieldLabel('participants'));
    }
    const conditions =
      includedHere || billing
        ? ''
        : commercialRateConditions(entry, policy, surcharge, pricing, locale);
    const tax =
      mixedTax && hasCommercialAmount(group, entry)
        ? pricing.publicationTax()[product.taxDisplayMode]
        : null;
    const meals = group.mealPolicies?.flatMap((meal) => {
      const bands = meal.mealBands.filter(
        (band) =>
          band.itemId === product.catalogId && band.priceVariantId === id,
      );
      if (!bands.length) return [];
      const ranges = bands.map(({ minMinutes, maxMinutes }) => {
        const min = formatDuration(minMinutes, duration, locale);
        if (minMinutes === maxMinutes) return min;
        return maxMinutes === null
          ? pricing.labels().fromLowercase + ' ' + min
          : min + ' - ' + formatDuration(maxMinutes, duration, locale);
      });
      return [{ meal, ranges: ranges.join(', ') }];
    });
    return {
      id,
      label,
      incremental,
      price: includedHere ? null : price,
      terms: terms.join(' - '),
      conditions,
      tax,
      meals,
      scope: includedHere
        ? commercialIncludedScope(group, entry, pricing, duration, locale)
        : null,
    };
  });
  return {
    id: group.id,
    name: group.name,
    billing,
    surcharge,
    availability,
    variants,
    scope:
      policy?.includedQuantity?.priceVariantId === null
        ? commercialIncludedScope(group, null, pricing, duration, locale)
        : null,
  };
}
