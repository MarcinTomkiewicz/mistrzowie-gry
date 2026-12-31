import {
  CATALOG_PROMOTION_KINDS,
  CATALOG_PROMOTION_SCOPES,
  type CatalogPromotion,
  type CatalogServiceFacts,
} from '../../types/catalog-agreement';
import { isValidIsoMonth } from '../../utils/date';
import {
  assertEdgeContract,
  createEdgeArrayReader,
  createEdgeLiteralReader,
  createEdgeNullableReader,
  readEdgeNullableString,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  readCatalogNullableCount,
  readCatalogPositive,
} from './catalog-fields';
import { readAmount } from './catalog-prices.contract';

const readFacts = createStrictEdgeObjectReader({
  participants: readCatalogNullableCount,
  facilitators: readCatalogNullableCount,
  groupSizes: createEdgeNullableReader(
    createEdgeArrayReader(readCatalogPositive),
  ),
});

export function readCatalogServiceFacts(
  value: unknown,
  path: string,
): CatalogServiceFacts {
  const facts = readFacts(value, path);
  const { groupSizes, participants, facilitators } = facts;
  if (groupSizes) {
    assertEdgeContract(
      groupSizes.length > 0 &&
        (facilitators === null || facilitators === groupSizes.length) &&
        (participants === null ||
          participants === groupSizes.reduce((sum, size) => sum + size, 0)),
      path,
      'consistent service group sizes',
    );
  }
  return facts;
}

const readPromotion = createStrictEdgeObjectReader({
  kind: createEdgeLiteralReader(CATALOG_PROMOTION_KINDS),
  value: readAmount,
  scope: createEdgeLiteralReader(CATALOG_PROMOTION_SCOPES),
  months: readCatalogNullableCount,
  startMonth: readEdgeNullableString,
});

export function readCatalogPromotion(
  value: unknown,
  path: string,
): CatalogPromotion {
  const promotion = readPromotion(value, path);
  const { kind, scope, months, startMonth } = promotion;
  assertEdgeContract(
    (kind !== 'percent' || promotion.value <= 100) &&
      (scope === 'months'
        ? months !== null && isValidIsoMonth(startMonth)
        : months === null && startMonth === null),
    path,
    'a promotion with the matching month interval and value',
  );
  return promotion;
}
