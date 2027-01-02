import type { Price, PricePresentation } from '../types/price';
import type { PricePresentationTranslations } from '../types/i18n/price';
import { formatNumber } from './number-format';

export function formatPrice(
  price: Price,
  translations: PricePresentationTranslations,
  fromLabel: string,
  locale: string,
  precisePercentage = false,
): PricePresentation {
  switch (price.type) {
    case 'fixed':
      return {
        value: formatUnitPrice(
          formatCurrency(price.amount, price.currency, locale),
          translations.units[price.unit],
        ),
        note: price.note,
      };
    case 'range':
      return {
        value: formatUnitPrice(
          `${formatCurrency(price.minAmount, price.currency, locale)} - ${formatCurrency(price.maxAmount, price.currency, locale)}`,
          translations.units[price.unit],
        ),
        note: price.note,
      };
    case 'from':
      return {
        value: formatUnitPrice(
          `${fromLabel} ${formatCurrency(price.amount, price.currency, locale)}`,
          translations.units[price.unit],
        ),
        note: price.note,
      };
    case 'percentage':
      return {
        value: formatPercentage(price, translations, locale, precisePercentage),
        note: price.note,
      };
    case 'actual_cost':
    case 'custom_quote':
      return { value: price.note, note: null };
  }
}

export function formatCurrency(
  value: number,
  currency: string,
  locale: string,
  currencyDisplay: 'code' | 'symbol' = 'code',
): string {
  return formatNumber(value, locale, {
    style: 'currency',
    currency,
    currencyDisplay,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatUnitPrice(value: string, unit: string): string {
  return `${value} / ${unit}`;
}

function formatPercentage(
  price: Extract<Price, { type: 'percentage' }>,
  translations: PricePresentationTranslations,
  locale: string,
  precise: boolean,
): string {
  const options = precise ? { maximumSignificantDigits: 21 } : undefined;
  const formatValue = (value: number) =>
    `+${formatNumber(value, locale, options)}%`;
  const percentage =
    price.value !== null
      ? formatValue(price.value)
      : price.minValue !== null && price.maxValue !== null
        ? `${formatValue(price.minValue)} - ${formatValue(price.maxValue)}`
        : '';

  return percentage
    ? `${percentage} ${translations.percentageBases[price.basis]}`
    : '';
}
