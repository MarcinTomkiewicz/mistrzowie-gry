import type contractCopy from '../../../../../public/assets/i18n/pl/contractCatalog.json';
import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../../core/configs/commercial-pages.config';
import { createCommercialPricingI18n } from '../../../core/translations/commercial-pricing.i18n';
import { createCommonActionsI18n } from '../../../core/translations/common.i18n';
import { createScopedSectionsI18n } from '../../../core/translations/scoped.i18n';
import { CATALOG_MEALS } from '../../../core/types/commercial-catalog';
import type { ContractPriceOption } from '../../../core/types/contract-terms-form';
import { formatCurrency, formatPrice } from '../../../core/utils/price-format';

const meals = CATALOG_MEALS.map((key) => ({
  key,
  field: `${key}Provided` as const,
}));

export function createContractTermsI18n() {
  const pricing = createCommercialPricingI18n();
  const copy = createScopedSectionsI18n<
    Pick<typeof contractCopy, 'sources' | 'terms'>
  >('contractCatalog', { sources: 'sources', terms: 'terms' });
  const locale = COMMERCIAL_PAGE_DEFAULT_LOCALE;
  return {
    ...copy,
    ...pricing,
    meals,
    actions: createCommonActionsI18n(),
    amount: (value: number | null) =>
      value === null
        ? pricing.values().unspecified
        : formatCurrency(value, 'PLN', locale),
    optionLabel: ({
      item,
      priceVariantId,
      price,
      period,
      parameters,
    }: ContractPriceOption) => {
      const variant = priceVariantId
        ? pricing.variantLabel(item.data.prices, priceVariantId)
        : item.data.addonPolicy?.availability === 'client_provided'
          ? pricing.commercial().addonAvailability.client_provided
          : pricing.copy().quantityRange;
      const rate =
        price &&
        formatPrice(
          price,
          pricing.price().presentation,
          pricing.labels().fromLowercase,
          locale,
          true,
        );
      return [
        item.data.name,
        variant,
        rate?.value,
        period && pricing.agreementPeriods()[period],
        parameters?.durationMinutes &&
          pricing.labels().durationMinutes + ': ' + parameters.durationMinutes,
        parameters?.meetingCount &&
          pricing.labels().meetingCount + ': ' + parameters.meetingCount,
        parameters?.frequency && pricing.frequencyLabel(parameters.frequency),
      ]
        .filter(Boolean)
        .join(' - ');
    },
  };
}
