import type { CatalogState } from '../../types/commercial-catalog';
import type { ContractFamilyContexts } from '../../types/contract-family-context';
import type { ContractFamily } from '../../types/contract-template';
import type { ContractFamilyContextSnapshot } from '../../types/contract-template-catalog-state';

export function createContractFamilySnapshot(
  families: readonly ContractFamily[],
  list: ContractFamilyContexts,
  {
    published,
    publishedRevision,
  }: Pick<CatalogState, 'published' | 'publishedRevision'>,
): ContractFamilyContextSnapshot | null {
  const contexts = new Map(
    list.contexts.map((context) => [context.familyId, context]),
  );
  if (
    families.length !== contexts.size ||
    families.some(({ family_id }) => !contexts.has(family_id)) ||
    list.catalogRevision !== publishedRevision ||
    (published === null) !== (publishedRevision === null)
  )
    return null;

  const categoriesById = new Map(
    published?.categories.map((category) => [category.id, category]),
  );
  const productsById = new Map(
    published?.items
      .filter((item) => item.kind === 'product')
      .map((product) => [product.id, product]),
  );
  for (const { categoryId, categoryStatus, products } of list.contexts) {
    if (
      categoryStatus === 'available' &&
      (categoryId === null ||
        categoriesById.get(categoryId)?.data.archived !== false)
    ) {
      return null;
    }
    for (const { productId, status } of products) {
      if (status !== 'available') continue;
      const product = productsById.get(productId);
      if (
        !product ||
        product.data.archived ||
        product.categoryId !== categoryId
      )
        return null;
    }
  }
  return {
    contexts,
    published,
    catalogRevision: publishedRevision,
    categoriesById,
    productsById,
  };
}
