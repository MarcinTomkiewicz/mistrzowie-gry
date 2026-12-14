import { computed } from '@angular/core';

import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../configs/commercial-pages.config';
import type { CatalogPolicy, CatalogPriceEntry, CatalogTierSource } from '../types/commercial-catalog';
import type {
  CatalogCooperationLength, CatalogCooperationUnit, CatalogFrequency, CatalogParameterRange,
} from '../types/catalog-service-parameters';
import { formatNumber, formatOptionalNumberRange, formatPluralNumber } from '../utils/number-format';
import {
  createCommonCommercialI18n, createCommonEntityStatusesI18n, createCommonLabelsI18n,
  createCommonPriceI18n, createCommonValuesI18n,
} from './common.i18n';
import { createScopedSectionsI18n } from './scoped.i18n';

type PricingCopy = typeof import('../../../../public/assets/i18n/pl/commercialPages.json')['pricing'];

export function createCommercialPricingI18n() {
  const { pricing: copy } = createScopedSectionsI18n<{ pricing: PricingCopy }>('commercialPages', { pricing: 'pricing' });
  const labels = createCommonLabelsI18n();
  const values = createCommonValuesI18n();
  const entityStatuses = createCommonEntityStatusesI18n();
  const price = createCommonPriceI18n();
  const commercial = createCommonCommercialI18n();
  const tierSources = computed<Record<CatalogTierSource, string>>(() => ({
    facilitators: labels().facilitator,
    participants: labels().participants,
    participants_per_facilitator: copy().participants,
  }));
  const serviceUnits = computed<Record<CatalogCooperationUnit, string>>(() => {
    const { day, week, semester, year } = labels();
    return { day, week, month: price().editor.billingUnits.month, semester, year };
  });

  const billingPeriods = computed(() => {
    const { session, event } = labels();
    const { day, week, month, semester, year } = serviceUnits();
    return { session, day, week, month, semester, package: price().editor.billingUnits.package, event, year };
  });

  const agreementPeriods = computed(() => ({ ...billingPeriods(), one_time: values().oneTime }));
  const quantitySources = computed<Record<CatalogPolicy['quantitySource'], string>>(() => ({
    ...copy().quantitySources,
    ...tierSources(),
    hours: labels().hours,
  }));

  function policyDetails(policy: CatalogPolicy, variantName: (id: string) => string): string[] {
    const labels = copy();
    const common = values();
    const { availability, defaultSelected, quantitySource, includedQuantity } = policy;
    const lines = [
      `${commercial().addonAvailability[availability]} - ${quantitySources()[quantitySource]}`,
      `${labels.defaultSelected}: ${defaultSelected ? common.yes : common.no}`,
    ];
    if (includedQuantity) {
      const { billingPeriod, multiplier, maxUnits, priceVariantId } = includedQuantity;
      const limit = quantitySource === 'participants_per_facilitator' ? labels.groupMax : labels.maxUnits;
      const variant = priceVariantId ? variantName(priceVariantId) : common.notApplicable;
      lines.push(
        `${labels.period}: ${agreementPeriods()[billingPeriod]}`,
        `${labels.multiplier}: ${multiplier} - ${limit}: ${maxUnits ?? labels.openTier}`,
        `${labels.priceVariant}: ${variant}`,
      );
    }
    return lines;
  }

  function variantLabel(entries: readonly Pick<CatalogPriceEntry, 'id' | 'label'>[], id: string) {
    const index = entries.findIndex((entry) => entry.id === id);
    return index < 0 ? copy().missingVariant : `${index + 1}. ${entries[index].label || copy().priceVariant}`;
  }

  return {
    copy,
    labels, values, entityStatuses, price, commercial,
    priceStatuses: computed(() => ({
      active: entityStatuses().active.feminine,
      planned: entityStatuses().planned.feminine,
    })),
    mealPercent: (value: number) => formatNumber(value, COMMERCIAL_PAGE_DEFAULT_LOCALE, { maximumFractionDigits: 4 }) + '%',
    billingPeriods,
    agreementPeriods,
    variantLabel,
    tierSources,
    serviceUnits,
    frequencyLabel: ({ count, interval, unit }: CatalogFrequency) => {
      const { frequencySummary } = copy();
      const { meetingForms, periodForms } = commercial();
      const locale = COMMERCIAL_PAGE_DEFAULT_LOCALE;
      const meetings = formatPluralNumber(count, meetingForms, locale);
      if (interval === 1) {
        const period = unit === 'week' ? values().weekly : values().monthly;
        return frequencySummary.single.replace('{{meetings}}', meetings).replace('{{period}}', period.toLocaleLowerCase(locale));
      }
      const period = formatPluralNumber(interval, periodForms[unit], locale);
      return frequencySummary.recurring.replace('{{meetings}}', meetings).replace('{{period}}', period);
    },
    cooperationLabel: ({ mode, count, unit }: CatalogCooperationLength) =>
      `${values()[mode]} ${formatPluralNumber(count, commercial().periodForms[unit], COMMERCIAL_PAGE_DEFAULT_LOCALE)}`,
    rangeLabel: ({ min, max }: CatalogParameterRange) => {
      const { from, to } = labels();
      return formatOptionalNumberRange(min, max, from, to, COMMERCIAL_PAGE_DEFAULT_LOCALE) ?? values().notProvided;
    },
    quantitySources,
    policyDetails,
  };
}
