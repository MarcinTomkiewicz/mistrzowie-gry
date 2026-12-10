import { computed } from '@angular/core';

import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../../core/configs/commercial-pages.config';
import {
  createCommonActionsI18n, createCommonEntityStatusesI18n,
  createCommonLabelsI18n, createCommonPriceI18n,
  createCommonStatusI18n, createCommonTableI18n, createCommonValuesI18n,
} from '../../../core/translations/common.i18n';
import { createScopedObjectI18n } from '../../../core/translations/scoped.i18n';
import type {
  CatalogAddon, CatalogBillingPeriod, CatalogCategory, CatalogChargeMode, CatalogIssue,
  CatalogTierSource, CatalogVersion,
} from '../../../core/types/commercial-catalog';
import type {
  CatalogCooperationLength, CatalogCooperationMode, CatalogCooperationUnit, CatalogFrequency, CatalogParameterRange,
  CatalogServicePresetKind,
} from '../../../core/types/catalog-service-parameters';
import type { PluralNumberTranslations } from '../../../core/types/number-format';
import { formatOptionalNumberRange, formatPluralNumber } from '../../../core/utils/number-format';

type CatalogCopy = {
  categories: string;
  addons: string;
  addonType: string;
  search: string;
  allCategories: string;
  allStatuses: string;
  snapshot: string;
  settings: string;
  settingsEditor: {
    backToOverview: string;
    conflict: string;
    discardTitle: string;
    discardMessage: string;
    discard: string;
  };
  noPublication: string;
  publishCatalog: string;
  publicationUnavailable: string;
  noResults: string;
  empty: string;
  categoryRequired: string;
  orderConflict: string;
  createCategory: string;
  createProduct: string;
  editCategory: string;
  editProduct: string;
  archiveTitle: string;
  archiveConfirm: string;
  taxDisplay: string;
  taxDisplayHelp: string;
  categoryRules: string;
  productDataTab: string;
  descriptionHelp: string;
  descriptions: {
    label: string;
    add: string;
    empty: string;
    archiveConfirm: string;
    duplicateName: string;
  };
  serviceTab: string;
  pricesAndSettlements: string;
  settlementParties: {
    label: string;
    description: string;
    add: string;
    archiveConfirm: string;
    inUse: string;
    duplicateName: string;
  };
  durationAndParticipants: string;
  meetingsAndCooperation: string;
  organization: string;
  priceParameters: string;
  durationMinutes: string;
  frequency: string;
  frequencyCount: string;
  cooperation: string;
  meetingCount: string;
  serviceParameters: {
    participants: string;
    facilitators: string;
    every: string;
    unit: string;
    cooperationCountLabel: string;
    cooperationModeLabel: string;
    custom: string;
    rangeRequired: string;
    meetingsRequired: string;
    cooperationModes: Record<CatalogCooperationMode, string>;
    frequencySummary: { single: string; recurring: string };
    meetingForms: PluralNumberTranslations;
    periodForms: Record<CatalogCooperationUnit, PluralNumberTranslations>;
    standards: string;
    tableParameters: string;
    presets: Record<CatalogServicePresetKind, { label: string; description: string }>;
    add: string;
    empty: string;
    duplicateName: string;
    archiveConfirm: string;
    inUse: string;
  };
  prices: string;
  noPrices: string;
  addPrice: string;
  priceVariant: string;
  priceLabel: string;
  primary: string;
  primaryHelp: string;
  period: string;
  periodHelp: string;
  chargeMode: string;
  billingRules: string;
  chargeHelp: Record<CatalogChargeMode, string>;
  priceStatus: string;
  tierSource: string;
  tierHelp: string;
  openTier: string;
  quantityRange: string;
  minTravelMinutes: string;
  hasMaxTravelMinutes: string;
  maxTravelMinutesInput: string;
  maxTravelMinutes: string;
  noTravelLimit: string;
  saved: string;
  categorySaved: string;
  categoryPreview: string;
  productPreview: string;
  addonPreview: string;
  productPrices: string;
  availableAddons: string;
  noAvailableAddons: string;
  unavailableAddons: string;
  contextDetails: string;
  informationalRate: string;
  billingRate: string;
  includedLimit: string;
  noIncludedLimit: string;
  defaultSelected: string;
  appliedCategoryRule: string;
  appliedProductRule: string;
  errors: Record<CatalogIssue['kind'], string>;
  validation: {
    invalid: string;
    invalidName: string;
    invalidPrice: string;
    structure: string;
    tier: string;
    tierSequence: string;
    parameters: string;
  };
  versions: Record<CatalogVersion, string>;
  addonClassifications: Record<CatalogAddon['data']['classification'], string>;
  tax: Record<CatalogCategory['data']['taxDisplayMode'], string>;
  billingPeriods: Record<Extract<CatalogBillingPeriod, 'week' | 'semester' | 'year'>, string>;
  chargeModes: Record<CatalogChargeMode, string>;
  tierSources: Record<Exclude<CatalogTierSource, 'participants' | 'facilitators'>, string>;
  availability: Record<CatalogAddon['data']['addonPolicy']['availability'], string>;
  quantitySources: Record<
    Exclude<CatalogAddon['data']['addonPolicy']['quantitySource'], CatalogTierSource | 'hours'>,
    string
  >;
};

export function createCommercialCatalogI18n() {
  const copy = createScopedObjectI18n<CatalogCopy>('adminCommercialCatalog', 'copy');
  const labels = createCommonLabelsI18n();
  const values = createCommonValuesI18n();
  const entityStatuses = createCommonEntityStatusesI18n();
  const price = createCommonPriceI18n();
  const tierSources = computed(() => ({
    facilitators: labels().facilitator,
    participants: labels().participants,
    participants_per_facilitator: copy().tierSources.participants_per_facilitator,
  }));
  const serviceUnits = computed(() => ({
    day: labels().day,
    week: copy().billingPeriods.week,
    month: price().editor.billingUnits.month,
    semester: copy().billingPeriods.semester,
    year: copy().billingPeriods.year,
  }));

  return {
    copy,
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
    billingPeriods: computed(() => ({
      session: labels().session,
      day: labels().day,
      week: copy().billingPeriods.week,
      month: price().editor.billingUnits.month,
      semester: copy().billingPeriods.semester,
      package: price().editor.billingUnits.package,
      event: labels().event,
      year: copy().billingPeriods.year,
    })),
    tierSources,
    serviceUnits,
    frequencyLabel: ({ count, interval, unit }: CatalogFrequency) => {
      const { frequencySummary, meetingForms, periodForms } = copy().serviceParameters;
      const locale = COMMERCIAL_PAGE_DEFAULT_LOCALE;
      const meetings = formatPluralNumber(count, meetingForms, locale);
      if (interval === 1) {
        const period = unit === 'week' ? values().weekly : values().monthly;
        return frequencySummary.single.replace('{{meetings}}', meetings).replace('{{period}}', period.toLocaleLowerCase(locale));
      }
      const period = formatPluralNumber(interval, periodForms[unit], locale);
      return frequencySummary.recurring.replace('{{meetings}}', meetings).replace('{{period}}', period);
    },
    cooperationLabel: ({ mode, count, unit }: CatalogCooperationLength) => {
      const { cooperationModes, periodForms } = copy().serviceParameters;
      return `${cooperationModes[mode]} ${formatPluralNumber(count, periodForms[unit], COMMERCIAL_PAGE_DEFAULT_LOCALE)}`;
    },
    rangeLabel: ({ min, max }: CatalogParameterRange) => {
      const { from, to } = labels();
      return formatOptionalNumberRange(min, max, from, to, COMMERCIAL_PAGE_DEFAULT_LOCALE) ?? values().notProvided;
    },
    quantitySources: computed(() => ({
      ...copy().quantitySources,
      ...tierSources(),
      hours: labels().hours,
    })),
  };
}

export function catalogOptions<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}
