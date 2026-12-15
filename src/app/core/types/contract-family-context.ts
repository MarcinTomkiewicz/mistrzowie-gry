const AVAILABILITY = ['available', 'not_published', 'archived'] as const;
export const CONTRACT_CATEGORY_STATUSES = ['unlinked', ...AVAILABILITY] as const;
export const CONTRACT_PRODUCT_STATUSES = [...AVAILABILITY, 'category_mismatch', 'category_unavailable'] as const;

export type ContractFamilyContext = {
  familyId: string;
  revision: number;
  categoryId: string | null;
  allowCategoryOnly: boolean;
  categoryStatus: typeof CONTRACT_CATEGORY_STATUSES[number];
  products: { productId: string; status: typeof CONTRACT_PRODUCT_STATUSES[number] }[];
  updatedAt: string | null;
};

export type ContractFamilyContexts = { catalogRevision: number | null; contexts: ContractFamilyContext[] };
export type SavedContractFamilyContext = { catalogRevision: number | null; context: ContractFamilyContext };

export type ContractFamilySelection = Pick<ContractFamilyContext, 'categoryId' | 'allowCategoryOnly'> & {
  productIds: string[];
};

export type ContractFamilyContextWrite = {
  family_id: string;
  expected_revision: number;
  expected_catalog_revision: number;
  category_id: string | null;
  allow_category_only: boolean;
  product_ids: string[];
};
