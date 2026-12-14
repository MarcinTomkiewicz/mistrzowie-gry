import { computed } from '@angular/core';

import type { CatalogListView } from '../../../core/configs/commercial-catalog.config';
import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../../core/configs/commercial-pages.config';
import type { CatalogRuleField } from '../../../core/factories/commercial-catalog/catalog-rule-form';
import {
  createCommonActionsI18n, createCommonCommercialI18n, createCommonDurationUnitI18n, createCommonEntityStatusesI18n,
  createCommonLabelsI18n, createCommonPriceI18n,
  createCommonStatusI18n, createCommonTableI18n, createCommonValuesI18n,
} from '../../../core/translations/common.i18n';
import { createScopedObjectI18n } from '../../../core/translations/scoped.i18n';
import type { CatalogPublicationError } from '../../../core/types/catalog-publication';
import type {
  CatalogAddon, CatalogCategory, CatalogChargeMode, CatalogIssue,
  CatalogLogisticsPolicy, CatalogLogisticsPurpose, CatalogMealDeductions, CatalogPolicy, CatalogPriceEntry, CatalogTierSource, CatalogVersion,
} from '../../../core/types/commercial-catalog';
import type {
  CatalogCooperationLength, CatalogCooperationUnit, CatalogFrequency, CatalogParameterRange,
  CatalogServicePresetKind,
} from '../../../core/types/catalog-service-parameters';
import { formatNumber, formatOptionalNumberRange, formatPluralNumber } from '../../../core/utils/number-format';
import { formatCurrency, formatPrice } from '../../../core/utils/price-format';

type CatalogCopy = typeof import('../../../../../public/assets/i18n/pl/adminCommercialCatalog.json')['copy'];

export function createCommercialCatalogI18n() {
  const local = createScopedObjectI18n<CatalogCopy>('adminCommercialCatalog', 'copy');
  const labels = createCommonLabelsI18n();
  const values = createCommonValuesI18n();
  const entityStatuses = createCommonEntityStatusesI18n();
  const price = createCommonPriceI18n();
  const commercial = createCommonCommercialI18n();
  const copy = computed(() => ({
    ...local(),
    tax: price().tax,
    availability: commercial().addonAvailability,
  } satisfies {
    tax: Record<CatalogCategory['data']['taxDisplayMode'], string>;
    availability: Record<CatalogPolicy['availability'], string>;
    addonClassifications: Record<CatalogAddon['data']['classification'], string>;
    chargeHelp: Record<CatalogChargeMode, string>;
    chargeModes: Record<CatalogChargeMode, string>;
    deductions: Record<keyof CatalogMealDeductions, string>;
    mealAllowance: {
      provided: Record<keyof CatalogMealDeductions, string>;
      payable: Record<CatalogLogisticsPurpose, string>;
    };
    errors: Record<CatalogIssue['kind'], string>;
    logisticsPurposes: Record<CatalogLogisticsPurpose, string>;
    serviceParameters: { presets: Record<CatalogServicePresetKind, { label: string; description: string }> };
    versions: Record<CatalogVersion, string>;
  }));
  const tierSources = computed<Record<CatalogTierSource, string>>(() => ({
    facilitators: labels().facilitator,
    participants: labels().participants,
    participants_per_facilitator: copy().serviceParameters.participants,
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

  function variantLabel(entries: readonly Pick<CatalogPriceEntry, 'id' | 'label'>[], id: string) {
    const index = entries.findIndex((entry) => entry.id === id);
    return index < 0 ? copy().missingVariant : `${index + 1}. ${entries[index].label || copy().priceVariant}`;
  }

  return {
    copy,
    publicationTax: computed(() => ({ ...copy().tax, audience_dependent: copy().publication.audienceTax })),
    publicationErrors: computed<Record<CatalogPublicationError['kind'], string>>(() => ({
      ...copy().publication.errors,
      forbidden: copy().errors.forbidden, contract: copy().errors.contract, failed: copy().errors.failed,
    })),
    ruleFields: computed<Record<CatalogRuleField, string>>(() => ({
      name: labels().name, descriptions: copy().descriptions.label, prices: copy().prices,
      duration: labels().duration, participants: copy().serviceParameters.participants,
      meetings: copy().meetingsAndCooperation, facilitators: labels().facilitatorCount,
      settlementPartyIds: copy().settlementParties.label, availability: copy().addonPolicy.availability,
      quantitySource: copy().addonPolicy.quantitySource, defaultSelected: copy().defaultSelected,
      includedQuantity: copy().rules.includedQuantity,
    })),
    createLabels: computed<Record<CatalogListView, string>>(() => ({
      categories: copy().createCategory, products: copy().createProduct,
      addons: copy().createAddon, logistics: copy().createTariff,
    })),
    actions: createCommonActionsI18n(),
    labels,
    status: createCommonStatusI18n(),
    table: createCommonTableI18n(),
    values,
    entityStatuses,
    priceStatuses: computed(() => ({
      active: entityStatuses().active.feminine,
      planned: entityStatuses().planned.feminine,
    })),
    minutes: createCommonDurationUnitI18n(),
    purposes: computed(() => catalogOptions(copy().logisticsPurposes)),
    policyLabel: ({ data }: CatalogLogisticsPolicy) => data.archived
      ? `${data.name} (${entityStatuses().archived.feminine})` : data.name,
    tariffLabel: (item: CatalogAddon, id: string) => {
      const variant = item.data.prices.find((entry) => entry.id === id);
      const label = item.data.name + ' - ' + variantLabel(item.data.prices, id);
      if (!variant?.price) return label;
      const rate = formatPrice(variant.price, price().presentation, labels().fromLowercase, COMMERCIAL_PAGE_DEFAULT_LOCALE);
      return label + ' - ' + rate.value;
    },
    mealUnits: computed(() => price().presentation.units),
    mealAmount: (value: number) => formatCurrency(value, 'PLN', COMMERCIAL_PAGE_DEFAULT_LOCALE),
    mealPercent: (value: number) => formatNumber(value, COMMERCIAL_PAGE_DEFAULT_LOCALE, { maximumFractionDigits: 4 }) + '%',
    billingPeriods,
    agreementPeriods: computed(() => ({ ...billingPeriods(), one_time: values().oneTime })),
    variantLabel,
    tierSources,
    serviceUnits,
    frequencyLabel: ({ count, interval, unit }: CatalogFrequency) => {
      const { frequencySummary } = copy().serviceParameters;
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
    quantitySources: computed<Record<CatalogPolicy['quantitySource'], string>>(() => ({
      ...copy().quantitySources,
      ...tierSources(),
      hours: labels().hours,
    })),
  };
}

export function catalogOptions<T extends string>(labels: Record<T, string>) {
  const options = [];
  for (const value in labels) {
    if (Object.hasOwn(labels, value)) options.push({ value, label: labels[value] });
  }
  return options;
}
