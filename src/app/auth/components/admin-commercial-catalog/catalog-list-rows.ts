import type { CatalogListView } from '../../../core/configs/commercial-catalog.config';
import { compareCatalogEntries } from '../../../core/domain/commercial-catalog/catalog-draft';
import { catalogTariffs } from '../../../core/domain/commercial-catalog/catalog-logistics';
import type {
  CatalogAddon, CatalogCategory, CatalogDocument, CatalogLogisticsPolicy, CatalogLogisticsPurpose, CatalogProduct,
} from '../../../core/types/commercial-catalog';

export type CatalogTariffLinks = {
  purpose: CatalogLogisticsPurpose;
  policies: CatalogLogisticsPolicy[];
};

export type CatalogRow =
  | { kind: 'category'; entry: CatalogCategory }
  | { kind: 'product'; entry: CatalogProduct; categoryName: string }
  | { kind: 'addon'; entry: CatalogAddon; tariff: CatalogTariffLinks | null };

export function catalogListRows(
  view: CatalogListView, snapshot: CatalogDocument, categories: readonly CatalogCategory[],
): CatalogRow[] {
  switch (view) {
    case 'categories':
      return categories.map((entry) => ({ kind: 'category', entry }));
    case 'addons':
      return snapshot.items.filter((item) => item.kind === 'addon')
        .filter(({ data }) => data.classification !== 'logistics')
        .sort(compareCatalogEntries)
        .map((entry) => ({ kind: 'addon', entry, tariff: null }));
    case 'logistics':
      return catalogTariffs(snapshot).sort((a, b) => compareCatalogEntries(a.item, b.item))
        .map(({ item, purpose }) => ({
          kind: 'addon', entry: item,
          tariff: {
            purpose,
            policies: snapshot.logisticsPolicies.filter(({ data }) =>
              data.mealBands.some(({ itemId }) => itemId === item.id)),
          },
        }));
    case 'products': {
      const byCategory = new Map<string, CatalogProduct[]>();
      for (const entry of snapshot.items) {
        if (entry.kind !== 'product') continue;
        const products = byCategory.get(entry.categoryId);
        if (products) products.push(entry);
        else byCategory.set(entry.categoryId, [entry]);
      }
      return categories.flatMap(({ id, data }) => (byCategory.get(id) ?? [])
        .sort(compareCatalogEntries)
        .map((entry) => ({ kind: 'product' as const, entry, categoryName: data.name })));
    }
  }
}
