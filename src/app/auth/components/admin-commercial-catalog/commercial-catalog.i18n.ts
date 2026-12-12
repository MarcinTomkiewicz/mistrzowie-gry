import { computed } from '@angular/core';

import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../../core/configs/commercial-pages.config';
import {
  createCommonActionsI18n, createCommonEntityStatusesI18n,
  createCommonLabelsI18n, createCommonPriceI18n,
  createCommonStatusI18n, createCommonTableI18n, createCommonValuesI18n,
} from '../../../core/translations/common.i18n';
import { createScopedObjectI18n } from '../../../core/translations/scoped.i18n';
import type {
  CatalogAddon, CatalogCategory, CatalogChargeMode, CatalogIssue,
  CatalogLogisticsPurpose, CatalogPriceEntry, CatalogTierSource, CatalogVersion,
} from '../../../core/types/commercial-catalog';
import type {
  CatalogCooperationLength, CatalogCooperationUnit, CatalogFrequency, CatalogParameterRange,
  CatalogServicePresetKind,
} from '../../../core/types/catalog-service-parameters';
import type { PluralNumberTranslations } from '../../../core/types/number-format';
import { formatOptionalNumberRange, formatPluralNumber } from '../../../core/utils/number-format';

type CatalogCopy = {
  categories: string;
  addons: string;
  addonType: string;
  addonDataTab: string;
  addonPolicy: {
    label: string;
    availability: string;
    quantitySource: string;
    multiplier: string;
    maxUnits: string;
    groupMax: string;
    capHelp: string;
    chooseSource: string;
    invalidVariant: string;
    standardPaid: string;
    clientProvidedPrices: string;
  };
  search: string;
  allCategories: string;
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
  editAddon: string;
  editTariff: string;
  archiveTitle: string;
  archiveConfirm: string;
  taxDisplay: string;
  taxDisplayHelp: string;
  categoryRules: string;
  productDataTab: string;
  descriptionHelp: string;
  descriptions: {
    label: string;
    name: string;
    definition: string;
    unlinked: string;
    duplicateDefinition: string;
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
    meetingPreset: string;
    unit: string;
    cooperationCountLabel: string;
    custom: string;
    inherit: string;
    defaultPreset: string;
    missingDefault: string;
    invalidDefault: string;
    rangeRequired: string;
    meetingsRequired: string;
    example: string;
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
  variantPermissions: string;
  referenceSource: string;
  perMeeting: string;
  integerOnly: string;
  fractional: string;
  logisticsPurposes: Record<CatalogLogisticsPurpose, string>;
  deductions: { breakfast: string; lunch: string; dinner: string };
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
    variantPermissions: string;
    referenceSource: string;
  };
  versions: Record<CatalogVersion, string>;
  addonClassifications: Record<CatalogAddon['data']['classification'], string>;
  tax: Record<CatalogCategory['data']['taxDisplayMode'], string>;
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
  const serviceUnits = computed(() => {
    const { day, week, semester, year } = labels();
    return { day, week, month: price().editor.billingUnits.month, semester, year };
  });

  const billingPeriods = computed(() => {
    const { session, event } = labels();
    const { day, week, month, semester, year } = serviceUnits();
    return { session, day, week, month, semester, package: price().editor.billingUnits.package, event, year };
  });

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
    billingPeriods,
    agreementPeriods: computed(() => ({ ...billingPeriods(), one_time: values().oneTime })),
    variantLabel: (entries: readonly Pick<CatalogPriceEntry, 'id' | 'label'>[], id: string) => {
      const index = entries.findIndex((entry) => entry.id === id);
      return index < 0 ? `${values().notProvided} (${id})` : `${index + 1}. ${entries[index].label || copy().priceVariant}`;
    },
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
      const { periodForms } = copy().serviceParameters;
      return `${values()[mode]} ${formatPluralNumber(count, periodForms[unit], COMMERCIAL_PAGE_DEFAULT_LOCALE)}`;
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
