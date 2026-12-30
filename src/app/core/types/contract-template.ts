import type { ContractTemplateConfiguration } from './contract-template-configuration.ts';

export const CONTRACT_TEMPLATE_STATUSES = [
  'staged',
  'active',
  'retired',
] as const;

export type ContractTemplateStatus =
  (typeof CONTRACT_TEMPLATE_STATUSES)[number];

export type ContractTemplate = {
  readonly template_id: string;
  readonly family: string;
  readonly status: ContractTemplateStatus;
  readonly original_filename: string;
  readonly pdf_sha256: string;
  readonly size_bytes: number;
  readonly created_at: string;
  readonly approved_at: string | null;
  readonly can_delete: boolean;
};

export const CONTRACT_FAMILY_DELETE_BLOCKERS = [
  'TEMPLATE_REFERENCES',
  'UPLOAD_PATH_HISTORY',
  'AUDIT_HISTORY',
  'AGREEMENT_REFERENCES',
  'STORAGE_OBJECTS',
] as const;
export type ContractFamilyDeleteBlocker =
  (typeof CONTRACT_FAMILY_DELETE_BLOCKERS)[number];

export type ContractFamily = {
  readonly family: string;
  readonly family_id: string;
  readonly label: string;
  readonly created_at: string;
  readonly can_delete: boolean;
  readonly delete_blockers: ContractFamilyDeleteBlocker[];
};

export type ContractConfiguration = Pick<
  ContractTemplate,
  'template_id' | 'family' | 'status' | 'pdf_sha256'
> & {
  readonly configuration_revision: number;
  readonly configuration: ContractTemplateConfiguration | null;
  readonly configuration_updated_at: string | null;
};

export type ContractTemplateUpload = { family: ContractFamily; file: File };
export type ContractFamilyExpectation = {
  family: string;
  expected_family_id: string;
  expected_label: string;
};
export type ContractFamilyWrite =
  | { action: 'createFamily'; family: string; label: string }
  | (ContractFamilyExpectation & { action: 'renameFamily'; label: string });
