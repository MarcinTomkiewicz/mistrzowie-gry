import type { ContractCatalogContext } from '../../types/contract-catalog-context';
import type {
  ContractPreparationContext,
  ContractPreparationSelection,
} from '../../types/contract-preparation-selection';
import type {
  ContractConfiguration,
  ContractFamily,
  ContractTemplate,
} from '../../types/contract-template';
import type { ContractFamilyContextSnapshot } from '../../types/contract-template-catalog-state';
import { equalJson } from '../../utils/equal-json';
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
    const choices = contractTemplateContexts(snapshot, family, template);
    if (!choices) return null;
    contexts.push(...choices);
  }
  return contexts;
}

export function contractTemplateContexts(
  snapshot: ContractFamilyContextSnapshot,
  family: ContractFamily,
  template: ContractTemplate,
): ContractPreparationContext[] | null {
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
    return [{ ...base, productId: null }];
  }
  if (categoryStatus !== 'available') return [];
  const contexts: ContractPreparationContext[] = [];
  if (allowCategoryOnly) contexts.push({ ...base, productId: null });
  for (const { productId, status } of products) {
    if (status === 'available') contexts.push({ ...base, productId });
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

export function matchesContractCatalogContext(
  selected: ContractPreparationContext,
  snapshot: ContractFamilyContextSnapshot,
  revision: ContractConfiguration,
  context: ContractCatalogContext,
): boolean {
  const { template, family, categoryId, productId } = selected;
  const linked = categoryId !== null;
  return (
    context.ready &&
    !context.selectionRequired &&
    context.linked === linked &&
    context.templateId === template.template_id &&
    context.templateStatus === template.status &&
    context.templateSha256 === template.pdf_sha256 &&
    revision.template_id === template.template_id &&
    revision.status === template.status &&
    revision.family === family.family &&
    template.family === family.family &&
    revision.pdf_sha256 === template.pdf_sha256 &&
    revision.configuration_revision === context.templateRevision &&
    revision.configuration !== null &&
    (linked || !revision.configuration.catalogBindings?.length) &&
    context.familyId === family.family_id &&
    equalJson(context.familyContext, snapshot.contexts.get(family.family_id)) &&
    context.familyContext.categoryId === categoryId &&
    context.catalogRevision === snapshot.catalogRevision &&
    (linked
      ? snapshot.catalogRevision !== null &&
        equalJson(context.category, snapshot.categoriesById.get(categoryId))
      : context.category === null) &&
    context.productId === productId &&
    (productId === null
      ? context.product === null
      : context.product?.id === productId &&
        context.product.categoryId === categoryId &&
        equalJson(
          context.product.data,
          snapshot.productsById.get(productId)?.data,
        ))
  );
}
