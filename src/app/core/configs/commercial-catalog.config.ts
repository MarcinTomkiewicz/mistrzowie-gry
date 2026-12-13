export const ADMIN_COMMERCIAL_CATALOG_ROUTE = 'catalog';
export const ADMIN_COMMERCIAL_CATALOG_PATH = `/admin/${ADMIN_COMMERCIAL_CATALOG_ROUTE}`;
export const ADMIN_COMMERCIAL_CATALOG_ENTRY_PATH = `${ADMIN_COMMERCIAL_CATALOG_PATH}/categories`;

export const CATALOG_LIST_VIEWS = ['categories', 'products', 'addons', 'logistics'] as const;
export type CatalogListView = typeof CATALOG_LIST_VIEWS[number];
export type CatalogAddonArea = Extract<CatalogListView, 'addons' | 'logistics'>;

export function readCatalogListView(value: unknown): CatalogListView {
  const view = CATALOG_LIST_VIEWS.find((entry) => entry === value);
  if (!view) throw new TypeError('Unknown commercial catalog view.');
  return view;
}
