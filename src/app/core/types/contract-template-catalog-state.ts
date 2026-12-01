import type { ContractConfiguration, ContractTemplate } from './contract-template';

export type CatalogStatus = 'initial' | 'loading' | 'ready' | 'error';
export type CatalogChange = 'upload' | 'family' | 'deleteFamily';
export type MutationReview = 'conflict' | 'unknown';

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
