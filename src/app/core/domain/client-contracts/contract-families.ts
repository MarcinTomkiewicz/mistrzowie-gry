import type { ContractFamilyContext, ContractFamilySelection } from '../../types/contract-family-context.ts';
import type { ContractFamily } from '../../types/contract-template.ts';
import { stringToSlug } from '../../utils/normalize-text.ts';

export function nextContractFamilyKey(label: string, families: ReadonlyMap<string, ContractFamily>): string {
  const slug = stringToSlug(label).replaceAll('-', '_');
  const base = (/^[a-z]/.test(slug) ? slug : 'rodzaj_' + slug).slice(0, 64).replace(/_+$/, '');
  let family = base;
  for (let index = 2; families.has(family); index++) {
    const suffix = '_' + index;
    family = base.slice(0, 64 - suffix.length) + suffix;
  }
  return family;
}

export function contractFamilyMode(categoryId: string | null, allowCategoryOnly: boolean, productCount: number) {
  if (categoryId === null) return !allowCategoryOnly && productCount === 0 ? 'unlinked' : null;
  if (productCount === 0) return allowCategoryOnly ? 'categoryOnly' : null;
  return allowCategoryOnly ? 'optional' : 'required';
}

export function matchesFamilySelection(context: ContractFamilyContext, selection: ContractFamilySelection): boolean {
  const ids = [...selection.productIds].sort();
  return context.categoryId === selection.categoryId && context.allowCategoryOnly === selection.allowCategoryOnly &&
    context.products.length === ids.length && context.products.every(({ productId }, index) => productId === ids[index]);
}
