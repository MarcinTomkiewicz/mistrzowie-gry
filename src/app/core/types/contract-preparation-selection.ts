import type { ContractFamily, ContractTemplate } from './contract-template';

export type ContractPreparationSelection = {
  familyId: string | null;
  categoryId: string | null;
  // No decision yet is distinct from an explicit category-only choice.
  product: { id: string | null } | null;
};

export type ContractPreparationContext = {
  family: ContractFamily;
  template: ContractTemplate;
  categoryId: string | null;
  productId: string | null;
};
