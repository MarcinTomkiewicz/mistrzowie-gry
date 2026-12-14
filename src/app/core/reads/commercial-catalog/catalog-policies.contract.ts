import { catalogDescriptionRequirementKey, hasValidCatalogDescriptionScope } from '../../domain/commercial-catalog/catalog-descriptions';
import {
  hasPolicyNamePlaceholder, invalidMealBandIndex, isMealDeduction, sameMealBand, validMealDeductionTotal,
} from '../../domain/commercial-catalog/catalog-logistics';
import { isMealPriceVariant } from '../../domain/commercial-catalog/catalog-prices';
import {
  CATALOG_DESCRIPTION_REQUIREMENT_KINDS, CATALOG_LOGISTICS_PURPOSES,
  type CatalogDescriptionRequirement, type CatalogLogisticsPolicy, type CatalogMealCalculation, type CatalogMealRequest,
} from '../../types/commercial-catalog';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, readEdgeBoolean, readEdgeObject,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  catalogUniqueArray, readCatalogDictionaryName, readCatalogId, readCatalogNull, readCatalogNullableCount,
  readCatalogPosition, readCatalogPositive,
} from './catalog-fields';
import { readAmount, readNonReference } from './catalog-prices.contract';

const requirement = {
  kind: createEdgeLiteralReader(CATALOG_DESCRIPTION_REQUIREMENT_KINDS),
  required: readEdgeBoolean,
};
const readGlobal = createStrictEdgeObjectReader({
  ...requirement, scope: createEdgeLiteralReader(['catalog']), targetId: readCatalogNull,
});
const readTargetedShape = createStrictEdgeObjectReader({
  ...requirement, scope: createEdgeLiteralReader(['category', 'item']), targetId: readCatalogId,
});

function readTargeted(value: unknown, path: string): CatalogDescriptionRequirement {
  const entry = readTargetedShape(value, path);
  assertEdgeContract(hasValidCatalogDescriptionScope(entry), path, 'an item or a product category requirement');
  return entry;
}

export const readDescriptionDefinitions = catalogUniqueArray(createStrictEdgeObjectReader({
  id: readCatalogId,
  data: createStrictEdgeObjectReader({
    name: readCatalogDictionaryName,
    position: readCatalogPosition,
    archived: readEdgeBoolean,
    requirements: catalogUniqueArray((value, path): CatalogDescriptionRequirement =>
      readEdgeObject(value, path)['scope'] === 'catalog' ? readGlobal(value, path) : readTargeted(value, path),
    (entry) => catalogDescriptionRequirementKey(entry.kind, entry)),
  }),
}), ({ id }) => id);

function readDeduction(value: unknown, path: string): number {
  assertEdgeContract(isMealDeduction(value), path, 'a deduction percentage with up to four decimal places');
  return value;
}

const readMealBand = createStrictEdgeObjectReader({
  minMinutes: readCatalogPositive,
  maxMinutes: readCatalogNullableCount,
  itemId: readCatalogId,
  priceVariantId: readCatalogId,
});

export const mealPolicyFields = {
  name: readCatalogDictionaryName,
  mealBands: createEdgeArrayReader(readMealBand),
  mealDeductions: createStrictEdgeObjectReader({
    breakfast: readDeduction, lunch: readDeduction, dinner: readDeduction,
  }),
};

const readPolicyShape = createStrictEdgeObjectReader({
  id: readCatalogId,
  data: createStrictEdgeObjectReader({
    ...mealPolicyFields,
    position: readCatalogPosition,
    archived: readEdgeBoolean,
    purpose: createEdgeLiteralReader(CATALOG_LOGISTICS_PURPOSES),
  }),
});

function readPolicy(value: unknown, path: string): CatalogLogisticsPolicy {
  const policy = readPolicyShape(value, path);
  assertEdgeContract(!hasPolicyNamePlaceholder(policy.data.name), `${path}.data.name`, 'a policy name without a placeholder');
  assertEdgeContract(validMealDeductionTotal(policy.data.mealDeductions), path, 'meal deductions totaling at most 100%');
  assertEdgeContract(invalidMealBandIndex(policy.data.mealBands) === -1,
    path, 'contiguous meal bands from minute one with an open last band');
  return policy;
}

export const readLogisticsPolicies = catalogUniqueArray(readPolicy, ({ id }) => id);

const readCalculation = createStrictEdgeObjectReader({
  policy: readPolicy,
  band: readMealBand,
  selectedVariant: (value: unknown, path: string) => {
    const variant = readNonReference(value, path);
    assertEdgeContract(isMealPriceVariant(variant), path, 'an active selected daily or half-day meal price');
    return variant;
  },
  facts: createStrictEdgeObjectReader({
    travelMinutes: readCatalogPositive,
    breakfastProvided: readEdgeBoolean,
    lunchProvided: readEdgeBoolean,
    dinnerProvided: readEdgeBoolean,
  }),
  rate: readAmount,
  deductionPercent: readDeduction,
  deductionAmount: readAmount,
  payableAmount: readAmount,
});

export function readCatalogMealCalculation(value: unknown, path: string, request: CatalogMealRequest): CatalogMealCalculation {
  const result = readCalculation(value, path);
  const { policy, band, selectedVariant, facts, rate } = result;
  const expected = request.facts;
  assertEdgeContract(policy.id === request.policyId && policy.data.purpose === request.purpose && !policy.data.archived &&
    facts.travelMinutes === expected.travelMinutes && facts.breakfastProvided === expected.breakfastProvided &&
    facts.lunchProvided === expected.lunchProvided && facts.dinnerProvided === expected.dinnerProvided,
    path, 'the requested active policy, purpose and meal facts');
  assertEdgeContract(policy.data.mealBands.some((entry) => sameMealBand(entry, band)) &&
    facts.travelMinutes >= band.minMinutes && (band.maxMinutes === null || facts.travelMinutes <= band.maxMinutes) &&
    selectedVariant.id === band.priceVariantId && selectedVariant.price.amount === rate &&
    result.deductionAmount <= rate && result.payableAmount <= rate,
    path, 'the matching meal band, selected price and rate');
  return result;
}
