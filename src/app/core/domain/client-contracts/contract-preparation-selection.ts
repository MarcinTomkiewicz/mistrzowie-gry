import type {
  ContractPreparationContext,
  ContractPreparationSelection,
} from '../../types/contract-preparation-selection';
import type {
  ContractFamily,
  ContractTemplate,
} from '../../types/contract-template';
import type { ContractFamilyContextSnapshot } from '../../types/contract-template-catalog-state';
import { getCatalogOrderEntries } from '../commercial-catalog/catalog-draft';
import { contractFamilyMode } from './contract-families';

export function contractPreparationContexts(
  snapshot: ContractFamilyContextSnapshot,
  families: readonly ContractFamily[],
  templates: readonly ContractTemplate[],
): ContractPreparationContext[] | null {
  const active = new Map<string, ContractTemplate>();
  for (const template of templates) {
    if (template.status !== 'active') continue;
    if (active.has(template.family)) return null;
    active.set(template.family, template);
  }
  const contexts: ContractPreparationContext[] = [];
  for (const family of families) {
    const template = active.get(family.family);
    if (!template) continue;
    const mapping = snapshot.contexts.get(family.family_id);
    if (!mapping) return null;
    const { categoryId, categoryStatus, allowCategoryOnly, products } = mapping;
    const mode = contractFamilyMode(
      categoryId,
      allowCategoryOnly,
      products.length,
    );
    if (!mode) return null;
    const base = { family, template, categoryId };
    if (mode === 'unlinked') {
      contexts.push({ ...base, productId: null });
      continue;
    }
    if (categoryStatus !== 'available') continue;
    if (allowCategoryOnly) contexts.push({ ...base, productId: null });
    for (const { productId, status } of products) {
      if (status === 'available') contexts.push({ ...base, productId });
    }
  }
  return contexts;
}

export function contractPreparationOptions(
  contexts: readonly ContractPreparationContext[],
  { published }: ContractFamilyContextSnapshot,
  { categoryId, product, familyId }: ContractPreparationSelection,
) {
  const families = new Map<string, ContractFamily>();
  const categories = new Set<string | null>();
  const productCategories = new Set<string | null>();
  const productIds = new Set<string | null>();
  const matches: ContractPreparationContext[] = [];

  // Each picker retains alternatives compatible with the other two decisions.
  for (const context of contexts) {
    const id = context.family.family_id;
    const sameFamily = familyId === null || id === familyId;
    const sameCategory =
      categoryId === null || context.categoryId === categoryId;
    const sameProduct =
      product === null ||
      (context.categoryId !== null && context.productId === product.id);
    if (sameCategory && sameProduct) families.set(id, context.family);
    if (sameFamily && sameProduct) categories.add(context.categoryId);
    if (sameFamily && sameCategory) {
      productCategories.add(context.categoryId);
      if (context.categoryId !== null) productIds.add(context.productId);
      if (sameProduct) matches.push(context);
    }
  }

  const category =
    productCategories.size === 1
      ? productCategories.values().next().value
      : null;
  return {
    categories: published
      ? getCatalogOrderEntries(published, { kind: 'category' }).filter(
          ({ id }) => categories.has(id),
        )
      : [],
    manualAllowed: categories.has(null),
    families: [...families.values()],
    products:
      published && category
        ? getCatalogOrderEntries(published, {
            kind: 'product',
            categoryId: category,
          }).filter(({ id }) => productIds.has(id))
        : [],
    categoryOnly: !!category && productIds.has(null),
    available: matches.length > 0,
    selected: matches.length === 1 ? matches[0] : null,
  };
}
