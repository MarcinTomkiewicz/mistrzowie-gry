import { CONTRACT_FIELD_ID } from '../../configs/client-contracts.config.ts';
import {
  CATALOG_AGREEMENT_PERIODS,
  CATALOG_QUANTITY_SOURCES,
} from '../../types/commercial-catalog.ts';
import type {
  AgreementLineRequest,
  IncludedPlacement,
  MealDay,
} from '../../types/contract-catalog-request.ts';
import { isValidIsoDate } from '../../utils/date.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import {
  isAgreementAmount,
  isAgreementCount,
  isAgreementPercent,
  isAgreementQuantity,
  isAgreementReason,
  isCatalogPromotion,
  matchesPromotionPeriod,
  matchesQuantitySource,
} from '../commercial-catalog/catalog-agreement.ts';

const placementFields = ['groupId', 'rowId', 'descriptionId'];
const itemFields = ['itemId', ...placementFields];

function isRequestId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu.test(value)
  );
}

export function isNullableRequestId(value: unknown): value is string | null {
  return value === null || isRequestId(value);
}

function hasPlacement(value: Record<string, unknown>): boolean {
  const { groupId, rowId, descriptionId } = value;
  return (
    isNullableRequestId(descriptionId) &&
    (groupId === null
      ? rowId === null
      : typeof groupId === 'string' &&
        CONTRACT_FIELD_ID.test(groupId) &&
        isRequestId(rowId))
  );
}

export function isIncludedPlacement(
  value: unknown,
): value is IncludedPlacement {
  return (
    isRecord(value) &&
    exactKeys(value, itemFields) &&
    isRequestId(value['itemId']) &&
    hasPlacement(value)
  );
}

export function isMealDay(value: unknown): value is MealDay {
  return (
    isRecord(value) &&
    exactKeys(value, [
      ...placementFields,
      'personKey',
      'serviceDate',
      'travelMinutes',
      'breakfastProvided',
      'lunchProvided',
      'dinnerProvided',
    ]) &&
    hasPlacement(value) &&
    isRequestId(value['personKey']) &&
    isValidIsoDate(value['serviceDate']) &&
    isAgreementCount(value['travelMinutes']) &&
    typeof value['breakfastProvided'] === 'boolean' &&
    typeof value['lunchProvided'] === 'boolean' &&
    typeof value['dinnerProvided'] === 'boolean'
  );
}

export function isAgreementLineRequest(
  value: unknown,
): value is AgreementLineRequest {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      ...itemFields,
      'priceVariantId',
      'quantitySource',
      'quantity',
      'billingPeriod',
      'agreedAmount',
      'reason',
      'percentage',
      'basisAmount',
      'promotion',
    ])
  )
    return false;
  const {
    itemId,
    priceVariantId,
    quantitySource,
    quantity,
    billingPeriod,
    agreedAmount,
    reason,
    percentage,
    basisAmount,
    promotion,
  } = value;
  const source = CATALOG_QUANTITY_SOURCES.find((s) => s === quantitySource);
  const period = CATALOG_AGREEMENT_PERIODS.find((p) => p === billingPeriod);
  return (
    isRequestId(itemId) &&
    hasPlacement(value) &&
    isNullableRequestId(priceVariantId) &&
    source !== undefined &&
    isAgreementQuantity(quantity) &&
    matchesQuantitySource(quantity, source, false) &&
    period !== undefined &&
    (reason === null || isAgreementReason(reason)) &&
    (agreedAmount === null ||
      (isAgreementAmount(agreedAmount) && reason !== null)) &&
    (percentage === null || isAgreementPercent(percentage)) &&
    (basisAmount === null || isAgreementAmount(basisAmount)) &&
    (priceVariantId !== null ||
      (percentage === null && basisAmount === null)) &&
    (promotion === null ||
      (isCatalogPromotion(promotion) &&
        matchesPromotionPeriod(promotion.scope, period) &&
        (promotion.kind !== 'amount' ||
          agreedAmount === null ||
          promotion.value <= agreedAmount)))
  );
}
