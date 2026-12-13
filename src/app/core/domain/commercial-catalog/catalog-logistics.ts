import {
  CATALOG_MAX_INTEGER, type CatalogDocument, type CatalogItem, type CatalogLogisticsPolicy,
  type CatalogLogisticsPurpose, type CatalogMealBand, type CatalogMealDeductions, type CatalogResolvedLogistics,
} from '../../types/commercial-catalog';
import { isActiveMealTariff } from './catalog-prices';

export function hasPolicyNamePlaceholder(name: string): boolean {
  return name.includes('[PH]');
}

export function isMealDeduction(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 100 && Math.round(value * 10000) / 10000 === value;
}

export function validMealDeductionTotal(deductions: CatalogMealDeductions): boolean {
  return Object.values(deductions).reduce((sum, rate) => sum + Math.round(rate * 10000), 0) <= 1000000;
}

export function invalidMealBandIndex(bands: readonly Pick<CatalogMealBand, 'minMinutes' | 'maxMinutes'>[]): number {
  if (!bands.length) return 0;
  return bands.findIndex(({ minMinutes, maxMinutes }, index) => {
    const previous = bands[index - 1];
    if (previous ? previous.maxMinutes === null || minMinutes !== previous.maxMinutes + 1 : minMinutes !== 1) return true;
    return index === bands.length - 1 ? maxMinutes !== null :
      maxMinutes === null || !Number.isInteger(maxMinutes) || maxMinutes < minMinutes || maxMinutes >= CATALOG_MAX_INTEGER;
  });
}

export function sameMealBand(a: CatalogMealBand, b: CatalogMealBand): boolean {
  return a.minMinutes === b.minMinutes && a.maxMinutes === b.maxMinutes &&
    a.itemId === b.itemId && a.priceVariantId === b.priceVariantId;
}

export function validMealTariffs(
  policies: readonly CatalogLogisticsPolicy[], items: ReadonlyMap<string, CatalogItem | CatalogResolvedLogistics>,
): boolean {
  const purposes = new Map<string, CatalogLogisticsPurpose>();
  for (const { data } of policies) {
    for (const { itemId, priceVariantId } of data.mealBands) {
      const item = items.get(itemId);
      if (item?.data.classification !== 'logistics' ||
        ('logisticsPurpose' in item && item.logisticsPurpose !== data.purpose) ||
        (purposes.has(itemId) && purposes.get(itemId) !== data.purpose) ||
        (!data.archived && !isActiveMealTariff(item.data, priceVariantId))) return false;
      purposes.set(itemId, data.purpose);
    }
  }
  return true;
}

// The raw item has no purpose. Archived bindings also reserve personnel tariffs.
function personnelTariffIds(policies: readonly CatalogLogisticsPolicy[]) {
  return new Set(policies.filter(({ data }) => data.purpose === 'personnel_reimbursement')
    .flatMap(({ data }) => data.mealBands.map(({ itemId }) => itemId)));
}

export function changedTariffPurpose(draft: CatalogDocument, policies: readonly CatalogLogisticsPolicy[]) {
  const before = personnelTariffIds(draft.logisticsPolicies);
  const after = personnelTariffIds(policies);
  return draft.items.find(({ id }) => before.has(id) !== after.has(id));
}

export function catalogTariffs(document: CatalogDocument) {
  const personnel = personnelTariffIds(document.logisticsPolicies);
  return document.items.filter((item) => item.kind === 'addon')
    .filter(({ data }) => data.classification === 'logistics')
    .map((item) => {
      const purpose: CatalogLogisticsPurpose = personnel.has(item.id) ? 'personnel_reimbursement' : 'client_charge';
      return { item, purpose };
    });
}

export function catalogMealTariffs(draft: CatalogDocument) {
  return catalogTariffs(draft).flatMap(({ item, purpose }) =>
    item.data.prices.filter(({ id }) => isActiveMealTariff(item.data, id)).map((variant) => ({
      item, purpose, value: { itemId: item.id, priceVariantId: variant.id },
    })));
}
