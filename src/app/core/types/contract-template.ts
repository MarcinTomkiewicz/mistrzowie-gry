import type { ContractFamilyDeleteBlocker, ContractTemplateConfiguration } from './contract-template-configuration.ts';

export const CONTRACT_TEMPLATE_STATUSES = ['staged', 'active', 'retired'] as const;
export const CONTRACT_TEMPLATE_ARTIFACTS = ['template', 'active_template'] as const;

export type ContractTemplateStatus = typeof CONTRACT_TEMPLATE_STATUSES[number];
export type ContractTemplateArtifact = typeof CONTRACT_TEMPLATE_ARTIFACTS[number];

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

export type ContractFamily = {
  readonly family: string;
  readonly family_id: string;
  readonly label: string;
  readonly created_at: string;
  readonly can_delete: boolean;
  readonly delete_blockers: ContractFamilyDeleteBlocker[];
};

export type ContractConfiguration = Pick<ContractTemplate, 'template_id' | 'family' | 'status' | 'pdf_sha256'> & {
  readonly configuration_revision: number;
  readonly configuration: ContractTemplateConfiguration | null;
  readonly configuration_updated_at: string | null;
};

export type ContractTemplateUpload = { family: ContractFamily; file: File };
export type ContractFamilyExpectation = { family: string; expected_family_id: string; expected_label: string };
export type ContractFamilyWrite =
  | { action: 'createFamily'; family: string; label: string }
  | (ContractFamilyExpectation & { action: 'renameFamily'; label: string });
