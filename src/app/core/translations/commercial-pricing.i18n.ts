import { computed } from '@angular/core';

import type { pricing as pricingCopy } from '../../../../public/assets/i18n/pl/commercialPages.json';
import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../configs/commercial-pages.config';
import {
  CATALOG_MEALS,
  type CatalogLogisticsPurpose,
  type CatalogPolicy,
  type CatalogPriceEntry,
  type CatalogTierSource,
} from '../types/commercial-catalog';
import type {
  CatalogCooperationLength,
  CatalogCooperationUnit,
  CatalogFrequency,
  CatalogParameterRange,
} from '../types/catalog-service-parameters';
import { normalizeText } from '../utils/normalize-text';
import {
  formatNumber,
  formatOptionalNumberRange,
  formatPluralNumber,
} from '../utils/number-format';
import {
  createCommonCommercialI18n,
  createCommonDurationUnitI18n,
  createCommonEntityStatusesI18n,
  createCommonLabelsI18n,
  createCommonPriceI18n,
  createCommonValuesI18n,
} from './common.i18n';
import { createScopedSectionsI18n } from './scoped.i18n';

export function createCommercialPricingI18n() {
  const { pricing } = createScopedSectionsI18n<{ pricing: typeof pricingCopy }>(
    'commercialPages',
    { pricing: 'pricing' },
  );
  const labels = createCommonLabelsI18n();
  const copy = computed(() => {
    const { durationMinutes, frequency } = labels();
    return { ...pricing(), durationMinutes, frequency };
  });
  const values = createCommonValuesI18n();
  const entityStatuses = createCommonEntityStatusesI18n();
  const price = createCommonPriceI18n();
  const commercial = createCommonCommercialI18n();
  const minutes = createCommonDurationUnitI18n();
  const tierSources = computed<Record<CatalogTierSource, string>>(() => ({
    facilitators: labels().facilitator,
    participants: labels().participants,
    participants_per_facilitator: copy().participants,
  }));
  const serviceUnits = computed<Record<CatalogCooperationUnit, string>>(() => {
    const { day, week, semester, year } = labels();
    return {
      day,
      week,
      month: price().editor.billingUnits.month,
      semester,
      year,
    };
  });

  const billingPeriods = computed(() => {
    const { session, event } = labels();
    const { day, week, month, semester, year } = serviceUnits();
    return {
      session,
      day,
      week,
      month,
      semester,
      package: price().editor.billingUnits.package,
      event,
      year,
    };
  });

  const agreementPeriods = computed(() => ({
    ...billingPeriods(),
    one_time: values().oneTime,
  }));
  const quantitySources = computed<
    Record<CatalogPolicy['quantitySource'], string>
  >(() => ({
    ...copy().quantitySources,
    ...tierSources(),
    hours: labels().hours,
    nights: labels().lodgingNights,
  }));

  function variantLabel(
    entries: readonly Pick<CatalogPriceEntry, 'id' | 'label'>[],
    id: string,
  ) {
    const index = entries.findIndex((entry) => entry.id === id);
    return index < 0
      ? copy().missingVariant
      : `${index + 1}. ${entries[index].label || copy().priceVariant}`;
  }

  return {
    copy,
    labels,
    values,
    entityStatuses,
    price,
    commercial,
    minutes,
    hasMealLabels: (...purposes: CatalogLogisticsPurpose[]) => {
      const { mealAllowance: meal } = pricing();
      const { fields } = commercial();
      return [
        fields?.logisticsPolicyName,
        fields?.travelMinutes,
        minutes().minutesShort,
        meal?.invalidMinutes,
        meal?.band,
        meal?.rate,
        meal?.deduction,
        ...CATALOG_MEALS.map((key) => meal?.provided?.[key]),
        ...purposes.map((purpose) => meal?.payable?.[purpose]),
      ].every((value) => normalizeText(value) !== null);
    },
    publicationTax: computed(() => ({
      ...price().tax,
      audience_dependent: copy().audienceTax,
    })),
    priceStatuses: computed(() => ({
      active: entityStatuses().active.feminine,
      planned: entityStatuses().planned.feminine,
    })),
    mealPercent: (value: number) =>
      formatNumber(value, COMMERCIAL_PAGE_DEFAULT_LOCALE, {
        maximumFractionDigits: 4,
      }) + '%',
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
        return frequencySummary.single
          .replace('{{meetings}}', meetings)
          .replace('{{period}}', period.toLocaleLowerCase(locale));
      }
      const period = formatPluralNumber(interval, periodForms[unit], locale);
      return frequencySummary.recurring
        .replace('{{meetings}}', meetings)
        .replace('{{period}}', period);
    },
    cooperationLabel: ({ mode, count, unit }: CatalogCooperationLength) =>
      `${values()[mode]} ${formatPluralNumber(count, commercial().periodForms[unit], COMMERCIAL_PAGE_DEFAULT_LOCALE)}`,
    marginalPersonLabel: ({
      min,
      max,
    }: NonNullable<CatalogPriceEntry['quantityRange']>) => {
      const { eachPersonFrom, personPair } = copy();
      const locale = COMMERCIAL_PAGE_DEFAULT_LOCALE;
      const first = formatNumber(min, locale);
      if (max === null) return eachPersonFrom.replace('{{first}}', first);
      if (max === min) {
        return (
          first +
          '. ' +
          price().editor.billingUnits.participant.toLocaleLowerCase(locale)
        );
      }
      const last = formatNumber(max, locale);
      if (max === min + 1) {
        return personPair.replace('{{first}}', first).replace('{{last}}', last);
      }
      const { from, toLowercase } = labels();
      return `${from} ${first}. ${toLowercase} ${last}. ${price().presentation.units.participant}`;
    },
    rangeLabel: ({ min, max }: CatalogParameterRange) => {
      const { from, to } = labels();
      return (
        formatOptionalNumberRange(
          min,
          max,
          from,
          to,
          COMMERCIAL_PAGE_DEFAULT_LOCALE,
        ) ?? values().notProvided
      );
    },
    quantitySources,
  };
}
