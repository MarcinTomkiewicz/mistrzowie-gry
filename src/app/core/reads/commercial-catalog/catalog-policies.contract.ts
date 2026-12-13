import { catalogDescriptionRequirementKey, hasValidCatalogDescriptionScope } from '../../domain/commercial-catalog/catalog-descriptions';
import {
  CATALOG_DESCRIPTION_REQUIREMENT_KINDS, CATALOG_LOGISTICS_PURPOSES,
  type CatalogDescriptionRequirement, type CatalogLogisticsPolicy,
} from '../../types/commercial-catalog';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, readEdgeBoolean, readEdgeObject,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  catalogUniqueArray, readCatalogDictionaryName, readCatalogId, readCatalogNull, readCatalogNullableCount,
  readCatalogPosition, readCatalogPositive,
} from './catalog-fields';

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
  assertEdgeContract(typeof value === 'number' && value >= 0 && value <= 100 &&
    Math.round(value * 10000) / 10000 === value, path, 'a deduction percentage with up to four decimal places');
  return value;
}

const readPolicies = catalogUniqueArray(createStrictEdgeObjectReader({
  id: readCatalogId,
  data: createStrictEdgeObjectReader({
    name: readCatalogDictionaryName,
    position: readCatalogPosition,
    archived: readEdgeBoolean,
    purpose: createEdgeLiteralReader(CATALOG_LOGISTICS_PURPOSES),
    mealBands: createEdgeArrayReader(createStrictEdgeObjectReader({
      minMinutes: readCatalogPositive,
      maxMinutes: readCatalogNullableCount,
      itemId: readCatalogId,
      priceVariantId: readCatalogId,
    })),
    mealDeductions: createStrictEdgeObjectReader({
      breakfast: readDeduction, lunch: readDeduction, dinner: readDeduction,
    }),
  }),
}), ({ id }) => id);

export function readLogisticsPolicies(value: unknown, path: string): CatalogLogisticsPolicy[] {
  const policies = readPolicies(value, path);
  for (const { data: { mealBands, mealDeductions } } of policies) {
    const total = Object.values(mealDeductions).reduce((sum, rate) => sum + Math.round(rate * 10000), 0);
    assertEdgeContract(total <= 1000000, path, 'meal deductions totaling at most 100%');
    assertEdgeContract(mealBands.at(-1)?.maxMinutes === null && mealBands.every(({ minMinutes, maxMinutes }, index) => {
      const previous = mealBands[index - 1];
      return (maxMinutes === null || minMinutes <= maxMinutes) &&
        (!previous ? minMinutes === 1 : previous.maxMinutes !== null && minMinutes === previous.maxMinutes + 1);
    }), path, 'contiguous meal bands from minute one with an open last band');
  }
  return policies;
}
