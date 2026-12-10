import { computed } from '@angular/core';

import {
  createCommonActionsI18n, createCommonEntityStatusesI18n,
  createCommonLabelsI18n, createCommonPriceI18n,
  createCommonStatusI18n, createCommonTableI18n, createCommonValuesI18n,
} from '../../../core/translations/common.i18n';
import { createScopedObjectI18n } from '../../../core/translations/scoped.i18n';
import type {
  CatalogAddon, CatalogBillingPeriod, CatalogCategory, CatalogChargeMode, CatalogIssue, CatalogProductChargeMode,
  CatalogTierSource, CatalogVersion,
} from '../../../core/types/commercial-catalog';
import type {
  CommercialCooperationLength, CommercialEditorDuration, CommercialFrequency, CommercialSessionCount,
} from '../../../core/types/commercial-product';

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
  participantLimits: string;
  participantsMin: string;
  participantsMax: string;
  participantsPerFacilitatorMax: string;
  sessions: string;
  sessionsCount: string;
  frequency: string;
  frequencyCount: string;
  cooperation: string;
  semesters: string;
  meetingCountMin: string;
  meetingCountMax: string;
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
  chargeHelp: Record<CatalogProductChargeMode, string>;
  priceStatus: string;
  tierSource: string;
  tierMin: string;
  tierMax: string;
  tierHelp: string;
  openTier: string;
  quantityRange: string;
  weeklyMeetings: string;
  monthlyMeetings: string;
  programMeetings: string;
  minTravelMinutes: string;
  hasMaxTravelMinutes: string;
  maxTravelMinutesInput: string;
  maxTravelMinutes: string;
  noTravelLimit: string;
  baseQuantitySource: string;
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
  durationModes: Record<Exclude<CommercialEditorDuration['mode'], 'not_applicable'>, string>;
  sessionModes: Record<Exclude<CommercialSessionCount['mode'], 'not_applicable' | 'per_month'>, string>;
  cooperationModes: Record<Exclude<CommercialCooperationLength['mode'], 'not_applicable' | 'one_time'>, string>;
  billingPeriods: Record<Extract<CatalogBillingPeriod, 'week' | 'semester' | 'year'>, string>;
  chargeModes: Record<CatalogChargeMode, string>;
  tierSources: Record<Exclude<CatalogTierSource, 'participants'>, string>;
  availability: Record<CatalogAddon['data']['addonPolicy']['availability'], string>;
  quantitySources: Record<
    Exclude<CatalogAddon['data']['addonPolicy']['quantitySource'], CatalogTierSource | 'facilitators' | 'hours'>,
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
    tables: copy().tierSources.tables,
    participants: labels().participants,
    participants_per_table: copy().tierSources.participants_per_table,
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
    quantitySources: computed(() => ({
      ...copy().quantitySources,
      ...tierSources(),
      facilitators: labels().facilitator,
      hours: labels().hours,
    })),
    durationModes: computed(() => ({ ...copy().durationModes, not_applicable: values().notApplicable })),
    sessionModes: computed(() => ({
      ...copy().sessionModes, per_month: values().monthly, not_applicable: values().notApplicable,
    })),
    frequencyModes: computed<Record<CommercialFrequency['mode'], string>>(() => ({
      weekly: values().weekly, monthly: values().monthly, one_time: values().oneTime,
      not_applicable: values().notApplicable,
    })),
    cooperationModes: computed(() => ({
      ...copy().cooperationModes, not_applicable: values().notApplicable, one_time: values().oneTime,
    })),
  };
}

export function catalogOptions<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}
