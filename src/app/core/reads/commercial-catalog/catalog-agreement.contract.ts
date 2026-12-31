import {
  isCatalogPromotion,
  isCatalogServiceFacts,
} from '../../domain/commercial-catalog/catalog-agreement';
import type {
  CatalogPromotion,
  CatalogServiceFacts,
} from '../../types/catalog-agreement';
import { assertEdgeContract } from '../../utils/edge-contract';

export function readCatalogServiceFacts(
  value: unknown,
  path: string,
): CatalogServiceFacts {
  assertEdgeContract(
    isCatalogServiceFacts(value),
    path,
    'consistent service group sizes',
  );
  return value;
}

export function readCatalogPromotion(
  value: unknown,
  path: string,
): CatalogPromotion {
  assertEdgeContract(
    isCatalogPromotion(value),
    path,
    'a promotion with the matching month interval and value',
  );
  return value;
}
