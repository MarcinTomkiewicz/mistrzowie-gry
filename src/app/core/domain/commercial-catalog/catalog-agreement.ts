import {
  CATALOG_PROMOTION_KINDS,
  CATALOG_PROMOTION_SCOPES,
  type CatalogServiceFacts,
  type CatalogPromotion,
} from '../../types/catalog-agreement.ts';
import {
  CATALOG_MAX_AMOUNT,
  CATALOG_MAX_INTEGER,
  type CatalogIncludedQuantity,
  type CatalogQuantityOption,
} from '../../types/commercial-catalog.ts';
import { isValidIsoMonth } from '../../utils/date.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';

function isScaledValue(
  value: unknown,
  max: number,
  scale: number,
): value is number {
  return (
    typeof value === 'number' &&
    value >= 0 &&
    value <= max &&
    Math.round(value * scale) / scale === value
  );
}

export function isAgreementAmount(value: unknown): value is number {
  return isScaledValue(value, CATALOG_MAX_AMOUNT, 100);
}

export function isAgreementPercent(value: unknown): value is number {
  return isScaledValue(value, 100, 10_000);
}

export function isAgreementQuantity(value: unknown): value is number {
  return isScaledValue(value, CATALOG_MAX_INTEGER, 10_000);
}

export function matchesQuantitySource(
  quantity: number,
  source: CatalogQuantityOption['quantitySource'],
  included: boolean,
): boolean {
  if (included) return Number.isInteger(quantity) && quantity > 0;
  if (source === 'one') return quantity === 1;
  return (
    Number.isInteger(quantity) ||
    [
      'manual',
      'hours',
      'facilitator_hours',
      'kilometers',
      'vehicle_kilometers',
    ].includes(source)
  );
}

export function isAgreementReason(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    [...value].length <= 2000 &&
    !/\p{Cc}/u.test(value)
  );
}

export function isAgreementCount(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= CATALOG_MAX_INTEGER
  );
}

export function isCatalogServiceFacts(
  value: unknown,
): value is CatalogServiceFacts {
  if (
    !isRecord(value) ||
    !exactKeys(value, ['participants', 'facilitators', 'groupSizes'])
  )
    return false;
  const { participants, facilitators, groupSizes } = value;
  if (
    (participants !== null && !isAgreementCount(participants)) ||
    (facilitators !== null && !isAgreementCount(facilitators))
  )
    return false;
  if (groupSizes === null) return true;
  if (
    !Array.isArray(groupSizes) ||
    !groupSizes.length ||
    (facilitators !== null && facilitators !== groupSizes.length)
  )
    return false;
  let total = 0;
  for (const size of groupSizes) {
    if (!isAgreementCount(size)) return false;
    total += size;
  }
  return (
    total <= CATALOG_MAX_INTEGER &&
    (participants === null || participants === total)
  );
}

export function isCatalogPromotion(value: unknown): value is CatalogPromotion {
  if (
    !isRecord(value) ||
    !exactKeys(value, ['kind', 'value', 'scope', 'months', 'startMonth'])
  )
    return false;
  const { kind, scope, months, startMonth } = value;
  return (
    CATALOG_PROMOTION_KINDS.some((k) => kind === k) &&
    CATALOG_PROMOTION_SCOPES.some((s) => scope === s) &&
    isAgreementAmount(value['value']) &&
    (kind !== 'percent' || value['value'] <= 100) &&
    (scope === 'months'
      ? isAgreementCount(months) && isValidIsoMonth(startMonth)
      : months === null && startMonth === null)
  );
}

export function matchesPromotionPeriod(
  scope: CatalogPromotion['scope'],
  period: CatalogIncludedQuantity['billingPeriod'],
): boolean {
  if (period === 'session') return true;
  return (
    ['one_time', 'package', 'event'].includes(period) === (scope === 'once')
  );
}
