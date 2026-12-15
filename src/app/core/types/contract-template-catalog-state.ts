import type { MenuItem } from 'primeng/api';

import type { CatalogCategory, CatalogDocument, CatalogProduct } from './commercial-catalog';
import type { ContractFamilyContext } from './contract-family-context';
import type { ContractConfiguration, ContractFamily, ContractTemplate } from './contract-template';

export type CatalogStatus = 'initial' | 'loading' | 'ready' | 'error';
export type CatalogChange = 'upload' | 'family' | 'deleteFamily';
export type MutationReview = 'conflict' | 'unknown';

export type ContractCatalogMutation =
  | { kind: CatalogChange | 'renameFamily' | 'context' }
  | { kind: 'reassignTemplate'; template: ContractTemplate }
  | { kind: 'delete'; deletion: TemplateDeletion };

export type ContractFamilyDialog = { mode: 'create' } | { mode: 'rename'; family: ContractFamily };

export type ContractFamilyContextSnapshot = {
  contexts: ReadonlyMap<string, ContractFamilyContext>;
  published: CatalogDocument | null;
  catalogRevision: number | null;
  categoriesById: ReadonlyMap<string, CatalogCategory>;
  productsById: ReadonlyMap<string, CatalogProduct>;
};

export type ContractFamilyContextEdit = {
  family: ContractFamily;
  context: ContractFamilyContext;
  published: CatalogDocument;
  catalogRevision: number;
};

export type ContractFamilyRow = {
  family: ContractFamily;
  deletionReasons: string[];
  template: string | undefined;
  mapping: { mode: string; category: string | null; products: string[] } | undefined;
};

export type ContractTemplateRow = {
  template: ContractTemplate;
  familyLabel: string | undefined;
  statusLabel: string;
  statusClass: string;
  menu: MenuItem[];
};

export type TemplateDeletion = {
  templateId: string;
  filename: string;
  confirmActive: boolean;
};

export type PendingTemplateDeletion = TemplateDeletion & { outcome: 'unknown' | 'cleanupFailed' };
export type ReassignmentReview = MutationReview | 'changed';

export type TemplateReassignment = { template: ContractTemplate; review: ReassignmentReview | null } & (
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; snapshot: ContractConfiguration }
);
