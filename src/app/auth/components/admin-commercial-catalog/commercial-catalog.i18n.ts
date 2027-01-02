import { computed } from '@angular/core';

import type { copy as catalogCopy } from '../../../../../public/assets/i18n/pl/adminCommercialCatalog.json';
import type { CatalogListView } from '../../../core/configs/commercial-catalog.config';
import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../../core/configs/commercial-pages.config';
import type { CatalogRuleField } from '../../../core/factories/commercial-catalog/catalog-rule-form';
import {
  createCommonActionsI18n,
  createCommonStatusI18n,
  createCommonTableI18n,
} from '../../../core/translations/common.i18n';
import { createCommercialPricingI18n } from '../../../core/translations/commercial-pricing.i18n';
import { createCommercialPageI18n } from '../../../core/translations/commercial-pages.i18n';
import {
  createScopedObjectI18n,
  createScopedSectionsI18n,
} from '../../../core/translations/scoped.i18n';
import type { CatalogPublicationError } from '../../../core/types/catalog-publication';
import {
  CATALOG_LOGISTICS_PURPOSES,
  type CatalogAddon,
  type CatalogCategory,
  type CatalogChargeMode,
  type CatalogIssue,
  type CatalogLogisticsPolicy,
  type CatalogLogisticsPurpose,
  type CatalogMealDeductions,
  type CatalogPolicy,
  type CatalogVersion,
} from '../../../core/types/commercial-catalog';
import type { CatalogServicePresetKind } from '../../../core/types/catalog-service-parameters';
import { formatCurrency, formatPrice } from '../../../core/utils/price-format';

export function createCommercialPublicationErrorsI18n() {
  const { publication, errors } = createScopedSectionsI18n<{
    publication: typeof catalogCopy.publication.errors;
    errors: typeof catalogCopy.errors;
  }>('adminCommercialCatalog', {
    publication: 'copy.publication.errors',
    errors: 'copy.errors',
  });
  return computed<Record<CatalogPublicationError['kind'], string>>(() => ({
    ...publication(),
    forbidden: errors().forbidden,
    contract: errors().contract,
    failed: errors().failed,
  }));
}

export function createCommercialCatalogI18n() {
  const local = createScopedObjectI18n<typeof catalogCopy>(
    'adminCommercialCatalog',
    'copy',
  );
  const page = createCommercialPageI18n();
  const pricing = createCommercialPricingI18n();
  const { labels, entityStatuses, price, commercial, variantLabel } = pricing;
  const copy = computed(() => {
    const catalog = local();
    const rates = pricing.copy();
    const { fields, addonAvailability } = commercial();
    const { addon, draftVersion, publishedVersion } = labels();
    const result = {
      ...catalog,
      ...rates,
      versions: { draft: draftVersion, published: publishedVersion },
      addonClassifications: {
        addon,
        variant: catalog.addonClassifications?.variant,
        logistics: rates.logistics,
        standard: catalog.addonClassifications?.standard,
      },
      meetingsAndCooperation: page.productFieldLabel('meetings'),
      period: fields?.billingPeriod,
      chargeMode: fields?.chargeMode,
      serviceParameters: {
        ...catalog.serviceParameters,
        participants: rates.participants,
        cooperationCountLabel: fields?.cooperationCount,
      },
      addonPolicy: {
        ...catalog.addonPolicy,
        quantitySource: fields?.quantitySource,
        multiplier: fields?.includedMultiplier,
        maxUnits: fields?.includedMaxUnits,
        groupMax: rates.groupMax,
      },
      mealAllowance: {
        ...catalog.mealAllowance,
        ...rates.mealAllowance,
        policy: fields?.logisticsPolicyName,
        travelMinutes: fields?.travelMinutes,
      },
      publication: {
        ...catalog.publication,
        unitDuration: rates.unitDuration,
        selectedVariant: rates.selectedVariant,
      },
      logisticsPolicies: { ...catalog.logisticsPolicies, bands: rates.bands },
      tax: price().tax,
      availability: addonAvailability,
    };
    return result satisfies {
      tax: Record<CatalogCategory['data']['taxDisplayMode'], string>;
      availability: Record<CatalogPolicy['availability'], string>;
      addonClassifications: Record<
        CatalogAddon['data']['classification'],
        string
      >;
      chargeHelp: Record<CatalogChargeMode, string>;
      chargeModes: Record<CatalogChargeMode, string>;
      deductions: Record<keyof CatalogMealDeductions, string>;
      mealAllowance: {
        provided: Record<keyof CatalogMealDeductions, string>;
        payable: Record<CatalogLogisticsPurpose, string>;
      };
      errors: Record<CatalogIssue['kind'], string>;
      logisticsPurposes: Record<CatalogLogisticsPurpose, string>;
      serviceParameters: {
        participants: string;
        presets: Record<
          CatalogServicePresetKind,
          { label: string; description: string }
        >;
      };
      versions: Record<CatalogVersion, string>;
    };
  });

  function policyDetails(
    policy: CatalogPolicy,
    variantName: (id: string) => string,
  ): string[] {
    const labels = copy();
    const common = pricing.values();
    const { availability, defaultSelected, quantitySource, includedQuantity } =
      policy;
    const lines = [
      `${labels.availability[availability]} - ${pricing.quantitySources()[quantitySource]}`,
      `${labels.defaultSelected}: ${defaultSelected ? common.yes : common.no}`,
    ];
    if (includedQuantity) {
      const { billingPeriod, multiplier, maxUnits, priceVariantId } =
        includedQuantity;
      const limit =
        quantitySource === 'participants_per_facilitator'
          ? labels.addonPolicy.groupMax
          : labels.addonPolicy.maxUnits;
      const variant = priceVariantId
        ? variantName(priceVariantId)
        : common.notApplicable;
      lines.push(
        `${labels.period}: ${pricing.agreementPeriods()[billingPeriod]}`,
        `${labels.addonPolicy.multiplier}: ${multiplier} - ${limit}: ${maxUnits ?? labels.openTier}`,
        `${labels.priceVariant}: ${variant}`,
      );
    }
    return lines;
  }

  return {
    ...pricing,
    policyDetails,
    copy,
    publicationErrors: createCommercialPublicationErrorsI18n(),
    ruleFields: computed<Record<CatalogRuleField, string>>(() => ({
      name: labels().name,
      descriptions: copy().descriptions.label,
      prices: copy().prices,
      duration: labels().duration,
      participants: copy().serviceParameters.participants,
      meetings: copy().meetingsAndCooperation,
      facilitators: labels().facilitatorCount,
      settlementPartyIds: copy().settlementParties.label,
      availability: labels().availability,
      quantitySource: copy().addonPolicy.quantitySource,
      defaultSelected: copy().defaultSelected,
      includedQuantity: copy().rules.includedQuantity,
    })),
    createLabels: computed<Record<CatalogListView, string>>(() => ({
      categories: copy().createCategory,
      products: copy().createProduct,
      addons: copy().createAddon,
      logistics: copy().createTariff,
    })),
    actions: createCommonActionsI18n(),
    status: createCommonStatusI18n(),
    table: createCommonTableI18n(),
    mealReady: computed(() =>
      pricing.hasMealLabels(...CATALOG_LOGISTICS_PURPOSES),
    ),
    purposes: computed(() => catalogOptions(copy().logisticsPurposes)),
    policyLabel: ({ data }: CatalogLogisticsPolicy) =>
      data.archived
        ? `${data.name} (${entityStatuses().archived.feminine})`
        : data.name,
    tariffLabel: (item: CatalogAddon, id: string) => {
      const variant = item.data.prices.find((entry) => entry.id === id);
      const label = item.data.name + ' - ' + variantLabel(item.data.prices, id);
      if (!variant?.price) return label;
      const rate = formatPrice(
        variant.price,
        price().presentation,
        labels().fromLowercase,
        COMMERCIAL_PAGE_DEFAULT_LOCALE,
      );
      return label + ' - ' + rate.value;
    },
    mealUnits: computed(() => price().presentation.units),
    mealAmount: (value: number) =>
      formatCurrency(value, 'PLN', COMMERCIAL_PAGE_DEFAULT_LOCALE),
  };
}

export function catalogOptions<T extends string>(labels: Record<T, string>) {
  const options = [];
  for (const value in labels) {
    if (Object.hasOwn(labels, value))
      options.push({ value, label: labels[value] });
  }
  return options;
}
