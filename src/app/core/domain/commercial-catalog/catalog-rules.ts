import type { CatalogDocument, CatalogProduct, CatalogRule } from '../../types/commercial-catalog';
import { allowsCatalogParameters } from './catalog-prices';
import { catalogReferenceCheck } from './catalog-references';

export type CatalogRuleScope = Pick<CatalogRule, 'categoryId' | 'productId'>;

export function catalogRuleTarget(document: CatalogDocument, { categoryId, productId }: CatalogRuleScope) {
  if ((categoryId === null) === (productId === null)) return null;
  const product = productId === null ? null : document.items.find((item): item is CatalogProduct =>
    item.kind === 'product' && item.id === productId);
  if (product === undefined) return null;
  const category = document.categories.find(({ id }) => id === (product ? product.categoryId : categoryId));
  return category ? { category, product } : null;
}

function sameScope(a: CatalogRuleScope, b: CatalogRuleScope): boolean {
  return a.categoryId === b.categoryId && a.productId === b.productId;
}

export function catalogScopeTaken(rules: readonly CatalogRule[], addonId: string, scope: CatalogRuleScope, exceptId?: string) {
  return rules.some((rule) => rule.addonId === addonId && rule.id !== exceptId && sameScope(rule, scope));
}

export function archiveCatalogRule(rule: CatalogRule): CatalogRule {
  return { ...rule, data: { archived: true, overrides: rule.data.overrides } };
}

export function catalogRuleUpdate(draft: CatalogDocument, entry: CatalogRule): CatalogRule | null {
  const previous = draft.rules.find(({ id }) => id === entry.id);
  if (previous && (previous.data.archived || previous.addonId !== entry.addonId || !sameScope(previous, entry))) return null;
  if (entry.data.archived) return previous ? archiveCatalogRule(previous) : null;

  const { addonPolicy, ...fields } = entry.data.overrides;
  if (!Object.keys(fields).length && (!addonPolicy || !Object.keys(addonPolicy).length)) return null;
  if (catalogScopeTaken(draft.rules, entry.addonId, entry, entry.id)) return null;
  return entry;
}

export function hasInvalidCatalogRuleLinks(document: CatalogDocument, rule: CatalogRule): boolean {
  if (rule.data.archived) return false;
  const addon = document.items.find(({ id }) => id === rule.addonId);
  const target = catalogRuleTarget(document, rule);
  const { overrides } = rule.data;
  return !target || target.category.data.archived || !!target.product?.data.archived ||
    addon?.kind !== 'addon' || addon.data.archived || addon.data.classification === 'logistics' ||
    !catalogReferenceCheck(document)(overrides, false) ||
    (!!overrides.prices && !allowsCatalogParameters(addon.data.variantParameterKeys, overrides.prices));
}
