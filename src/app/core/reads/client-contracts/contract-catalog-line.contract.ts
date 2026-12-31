import { CONTRACT_FIELD_ID } from '../../configs/client-contracts.config';
import { isActiveMealTariff } from '../../domain/commercial-catalog/catalog-prices';
import type { CatalogLogisticsPolicy } from '../../types/commercial-catalog';
import type {
  MealAllowance,
  ResolvedAgreementLine,
} from '../../types/contract-catalog-line';
import { isValidIsoDate } from '../../utils/date';
import {
  assertEdgeContract,
  createEdgeLiteralReader,
  createEdgeNullableReader,
  readEdgeObject,
  readEdgeString,
} from '../../utils/edge-contract';
import { equalJson } from '../../utils/equal-json';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { readCatalogPromotion } from '../commercial-catalog/catalog-agreement.contract';
import {
  readCatalogId,
  readCatalogNullableId,
} from '../commercial-catalog/catalog-fields';
import { readMealCalculation } from '../commercial-catalog/catalog-policies.contract';
import { readAmount } from '../commercial-catalog/catalog-prices.contract';
import { readResolvedCatalogParameters } from '../commercial-catalog/catalog-service-parameters.contract';
import {
  assertAgreementSource,
  readAgreementSource,
  readSelectedDescription,
  readSelectedVariant,
  readQuantityTiers,
} from './contract-catalog-source.contract';
import {
  assertAgreementAmounts,
  readAgreementPercent,
  readLineValues,
  readMealValues,
} from './contract-catalog-values.contract';

function isClientPolicy(
  policy: CatalogLogisticsPolicy,
): policy is MealAllowance['policy'] {
  return policy.data.purpose === 'client_charge' && !policy.data.archived;
}

function readMealAllowance(value: unknown, path: string): MealAllowance {
  const { personKey, serviceDate, ...fields } = readEdgeObject(value, path);
  const calculation = readMealCalculation(fields, path);
  const { policy } = calculation;
  assertEdgeContract(
    isClientPolicy(policy) && isValidIsoDate(serviceDate),
    path,
    'a client meal on a calendar date',
  );
  return {
    ...calculation,
    policy,
    personKey: readCatalogId(personKey, path + '.personKey'),
    serviceDate,
  };
}

const lineFields = {
  itemId: readCatalogId,
  kind: createEdgeLiteralReader(['product', 'addon']),
  groupId: createEdgeNullableReader((value: unknown, path: string) => {
    const id = readEdgeString(value, path);
    assertEdgeContract(
      CONTRACT_FIELD_ID.test(id),
      path,
      'a configured group identifier',
    );
    return id;
  }),
  rowId: readCatalogNullableId,
  sourceDefinition: readAgreementSource,
  descriptionId: readCatalogNullableId,
  selectedDescription: readSelectedDescription,
  effectiveParameters: readResolvedCatalogParameters,
  selectedVariant: readSelectedVariant,
  quantityTiers: readQuantityTiers,
  agreedAmount: createEdgeNullableReader(readAmount),
  agreementReason: createEdgeNullableReader((value: unknown, path: string) => {
    const reason = readEdgeString(value, path);
    assertEdgeContract(
      reason.trim().length > 0 &&
        [...reason].length <= 2000 &&
        !/\p{Cc}/u.test(reason),
      path,
      'an agreement reason without control characters',
    );
    return reason;
  }),
  percentage: createEdgeNullableReader(readAgreementPercent),
  percentageBasisAmount: createEdgeNullableReader(readAmount),
  promotion: createEdgeNullableReader(readCatalogPromotion),
};

const readOrdinaryLine = createStrictEdgeObjectReader({
  ...lineFields,
  values: readLineValues,
});
const readMealLine = createStrictEdgeObjectReader({
  ...lineFields,
  values: readMealValues,
  mealAllowance: readMealAllowance,
});

function assertMeal(line: ResolvedAgreementLine, path: string) {
  const source = line.sourceDefinition;
  const logistics = 'logisticsPurpose' in source;
  assertEdgeContract(
    !!line.mealAllowance ===
      (logistics && line.values.quantitySource === 'person_days'),
    path,
    'a meal allowance only on a person-day tariff',
  );
  if (!line.mealAllowance) return;
  const { mealAllowance: meal, values } = line;
  assertEdgeContract(
    logistics &&
      isActiveMealTariff(source.data, meal.band.priceVariantId) &&
      meal.band.itemId === source.id &&
      equalJson(meal.selectedVariant, line.selectedVariant) &&
      values.quantity === 1 &&
      values.catalogAmount === meal.rate &&
      values.logisticsPolicyName === meal.policy.data.name &&
      values.travelMinutes === meal.facts.travelMinutes &&
      values.mealDeductionPercent === meal.deductionPercent &&
      values.mealDeductionAmount === meal.deductionAmount,
    path,
    'the client meal rate, facts and deduction for this day',
  );
}

function assertQuantityAndPlacement(line: ResolvedAgreementLine, path: string) {
  const { kind, groupId, rowId, sourceDefinition, values } = line;
  const product = kind === 'product';
  const logistics = 'logisticsPurpose' in sourceDefinition;
  const { quantity, quantitySource, isIncluded } = values;
  assertEdgeContract(
    (groupId === null) === (rowId === null) &&
      (product
        ? groupId === null
        : logistics || isIncluded || groupId !== null),
    path,
    'a base product or a matching group and row',
  );
  assertEdgeContract(
    (quantity > 0 || (!product && !logistics && !isIncluded)) &&
      (quantitySource !== 'one' || isIncluded || quantity === 1) &&
      (Number.isInteger(quantity) ||
        (!isIncluded &&
          [
            'manual',
            'hours',
            'facilitator_hours',
            'kilometers',
            'vehicle_kilometers',
          ].includes(quantitySource))),
    path,
    'a quantity consistent with the unit and placement',
  );
}

export function readResolvedAgreementLine(
  value: unknown,
  path: string,
): ResolvedAgreementLine {
  const row = readEdgeObject(value, path);
  const line: ResolvedAgreementLine = Object.hasOwn(row, 'mealAllowance')
    ? readMealLine(row, path)
    : readOrdinaryLine(row, path);
  assertAgreementSource(line, path);
  assertQuantityAndPlacement(line, path);
  assertMeal(line, path);
  assertAgreementAmounts(line, path);
  return line;
}
