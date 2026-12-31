import { PRICE_TYPES } from '../../configs/price.config';
import { numberBetween } from '../../domain/client-contracts/contract-shape';
import {
  CATALOG_PROMOTION_KINDS,
  CATALOG_PROMOTION_SCOPES,
} from '../../types/catalog-agreement';
import {
  CATALOG_COOPERATION_MODES,
  CATALOG_COOPERATION_UNITS,
  CATALOG_FREQUENCY_UNITS,
} from '../../types/catalog-service-parameters';
import {
  CATALOG_AGREEMENT_PERIODS,
  CATALOG_AVAILABILITIES,
  CATALOG_PRICE_UNITS,
  CATALOG_QUANTITY_SOURCES,
  CATALOG_MAX_INTEGER,
} from '../../types/commercial-catalog';
import type {
  AgreementLineValues,
  ResolvedAgreementLine,
} from '../../types/contract-catalog-line';
import {
  assertEdgeContract,
  createEdgeLiteralReader,
  createEdgeNullableReader,
  readEdgeBoolean,
  readEdgeNullableString,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  readCatalogDictionaryName,
  readCatalogNullableCount,
  readCatalogNullableId,
  readCatalogPositive,
} from '../commercial-catalog/catalog-fields';
import { readAmount } from '../commercial-catalog/catalog-prices.contract';

function readNonNegative(value: unknown, path: string) {
  assertEdgeContract(
    typeof value === 'number' && Number.isFinite(value) && value >= 0,
    path,
    'a nonnegative number',
  );
  return value;
}
export const readNullableTotal = createEdgeNullableReader(readNonNegative);
export function readAgreementPercent(value: unknown, path: string) {
  assertEdgeContract(
    numberBetween(value, 0, 100) && Math.round(value * 10000) / 10000 === value,
    path,
    'a percentage with at most four decimals',
  );
  return value;
}

const discountMode = createEdgeLiteralReader([
  'none',
  ...CATALOG_PROMOTION_KINDS,
]);
const valueFields = {
  itemName: readCatalogDictionaryName,
  descriptionText: readEdgeNullableString,
  settlement: readEdgeNullableString,
  priceVariantId: readCatalogNullableId,
  priceType: createEdgeNullableReader(createEdgeLiteralReader(PRICE_TYPES)),
  priceUnit: createEdgeNullableReader(
    createEdgeLiteralReader(CATALOG_PRICE_UNITS),
  ),
  billingPeriod: createEdgeLiteralReader(CATALOG_AGREEMENT_PERIODS),
  chargeMode: createEdgeLiteralReader(['selected', 'tiers', 'unpriced']),
  amountBasis: createEdgeLiteralReader(['unit', 'quantity_total']),
  quantitySource: createEdgeLiteralReader(CATALOG_QUANTITY_SOURCES),
  quantity: (value: unknown, path: string) => {
    assertEdgeContract(
      numberBetween(value, 0, CATALOG_MAX_INTEGER) &&
        Math.round(value * 10000) / 10000 === value,
      path,
      'a quantity with at most four decimals',
    );
    return value;
  },
  availability: createEdgeLiteralReader(
    CATALOG_AVAILABILITIES.filter((v) => v !== 'unavailable'),
  ),
  isIncluded: readEdgeBoolean,
  isClientProvided: readEdgeBoolean,
  includedMaxUnits: readCatalogNullableCount,
  includedMultiplier: readCatalogNullableCount,
  includedWorkMinutes: readNullableTotal,
  includedDiscountPercent: createEdgeLiteralReader([0, 100]),
  catalogAmount: readNullableTotal,
  referenceAmount: readNullableTotal,
  referenceTotal: readNullableTotal,
  baseAmount: readNullableTotal,
  amountAfterPromotion: readNullableTotal,
  totalBeforePromotion: readNullableTotal,
  totalAfterPromotion: readNullableTotal,
  promotionKind: discountMode,
  promotionScope: createEdgeLiteralReader([
    'none',
    ...CATALOG_PROMOTION_SCOPES,
  ]),
  promotionValue: readAmount,
  promotionMonths: readCatalogNullableCount,
  discountMode,
  discountPercent: createEdgeNullableReader(readAgreementPercent),
  discountAmount: readNullableTotal,
  durationMinutes: readCatalogNullableCount,
  meetingCount: readCatalogNullableCount,
  frequencyCount: readCatalogNullableCount,
  frequencyInterval: readCatalogNullableCount,
  frequencyUnit: createEdgeNullableReader(
    createEdgeLiteralReader(CATALOG_FREQUENCY_UNITS),
  ),
  cooperationCount: readCatalogNullableCount,
  cooperationMode: createEdgeNullableReader(
    createEdgeLiteralReader(CATALOG_COOPERATION_MODES),
  ),
  cooperationUnit: createEdgeNullableReader(
    createEdgeLiteralReader(CATALOG_COOPERATION_UNITS),
  ),
  participantsMin: readCatalogNullableCount,
  participantsMax: readCatalogNullableCount,
  facilitatorsMin: readCatalogNullableCount,
  facilitatorsMax: readCatalogNullableCount,
};

export const readLineValues = createStrictEdgeObjectReader(valueFields);
export const readMealValues = createStrictEdgeObjectReader({
  ...valueFields,
  logisticsPolicyName: readCatalogDictionaryName,
  travelMinutes: readCatalogPositive,
  mealDeductionPercent: readAgreementPercent,
  mealDeductionAmount: readAmount,
});

function matchesLineTotal(
  { amountBasis, quantity }: AgreementLineValues,
  amount: number | null,
  total: number | null,
): boolean {
  if (amount === null || total === null) return amount === total;
  if (amountBasis === 'quantity_total' || quantity === 1)
    return total === amount;
  // For other nonzero quantities the resolver owns rounding.
  return quantity !== 0 || total === 0;
}

export function assertAgreementAmounts(
  line: ResolvedAgreementLine,
  path: string,
) {
  const {
    values: v,
    agreedAmount,
    agreementReason,
    promotion,
    mealAllowance,
    percentage,
    percentageBasisAmount,
  } = line;
  const included = v.availability === 'included';
  const free = included || v.availability === 'client_provided';
  const computed = v.priceType === 'fixed' || v.priceType === 'percentage';
  const quote =
    v.priceType === 'range' ||
    v.priceType === 'from' ||
    v.priceType === 'custom_quote';
  assertEdgeContract(
    v.isIncluded === included &&
      v.isClientProvided === (v.availability === 'client_provided') &&
      v.includedDiscountPercent === (included ? 100 : 0) &&
      (included && v.durationMinutes !== null
        ? v.includedWorkMinutes !== null &&
          Number.isInteger(v.includedWorkMinutes) &&
          BigInt(v.includedWorkMinutes) ===
            BigInt(v.durationMinutes) * BigInt(v.quantity)
        : v.includedWorkMinutes === null),
    path,
    'consistent included and client-provided values',
  );

  assertEdgeContract(
    computed === (v.catalogAmount !== null) &&
      (!quote || free || agreedAmount !== null) &&
      (agreedAmount === null ||
        (!free && !mealAllowance && agreementReason !== null)) &&
      (v.priceType === 'percentage' ||
        (percentage === null && percentageBasisAmount === null)) &&
      v.referenceAmount === (agreedAmount ?? v.catalogAmount) &&
      v.baseAmount ===
        (free ? 0 : (mealAllowance?.payableAmount ?? v.referenceAmount)),
    path,
    'canonical reference and payable amounts including unresolved actual costs',
  );
  assertEdgeContract(
    (v.amountAfterPromotion === null) === (v.baseAmount === null) &&
      matchesLineTotal(v, v.referenceAmount, v.referenceTotal) &&
      matchesLineTotal(v, v.baseAmount, v.totalBeforePromotion) &&
      matchesLineTotal(v, v.amountAfterPromotion, v.totalAfterPromotion) &&
      (free ||
        mealAllowance !== undefined ||
        v.totalBeforePromotion === v.referenceTotal) &&
      (!free || (v.totalBeforePromotion === 0 && v.totalAfterPromotion === 0)),
    path,
    'reference and payable totals consistent with the amount basis and quantity',
  );
  if (promotion) {
    const once = promotion.scope === 'once';
    assertEdgeContract(
      !free &&
        !mealAllowance &&
        v.baseAmount !== null &&
        v.amountAfterPromotion !== null &&
        v.amountAfterPromotion <= v.baseAmount &&
        v.totalBeforePromotion !== null &&
        v.totalAfterPromotion !== null &&
        v.totalAfterPromotion <= v.totalBeforePromotion &&
        (promotion.kind !== 'amount' || promotion.value <= v.baseAmount) &&
        (!['one_time', 'package', 'event'].includes(v.billingPeriod) || once) &&
        (!['month', 'week', 'day', 'semester', 'year'].includes(
          v.billingPeriod,
        ) ||
          !once),
      path,
      'a promotion applicable to the billing period and base amount',
    );
  } else {
    assertEdgeContract(
      v.amountAfterPromotion === v.baseAmount &&
        v.totalBeforePromotion === v.totalAfterPromotion,
      path,
      'unchanged payable amounts without promotion',
    );
  }
  assertEdgeContract(
    v.promotionKind === (promotion?.kind ?? 'none') &&
      v.promotionScope === (promotion?.scope ?? 'none') &&
      v.promotionValue === (promotion?.value ?? 0) &&
      v.promotionMonths === (promotion?.months ?? null) &&
      v.discountMode === (included ? 'percent' : v.promotionKind) &&
      v.discountPercent ===
        (included
          ? 100
          : promotion?.kind === 'percent'
            ? promotion.value
            : null) &&
      (promotion?.kind === 'amount'
        ? v.discountAmount !== null &&
          v.totalBeforePromotion !== null &&
          v.totalAfterPromotion !== null &&
          Math.round(v.discountAmount * 100) ===
            Math.round(v.totalBeforePromotion * 100) -
              Math.round(v.totalAfterPromotion * 100)
        : v.discountAmount === null),
    path,
    'matching promotion and discount fields',
  );
}
