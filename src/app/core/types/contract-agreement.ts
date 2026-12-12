import type { ContractTemplateConfiguration, ContractValues } from './contract-template-configuration.ts';

export const CONTRACT_ARTIFACTS = ['template', 'active_template', 'agreement', 'agreement_template', 'agreement_version'] as const;
export type ContractArtifact = typeof CONTRACT_ARTIFACTS[number];

export const CONTRACT_PARTY_KINDS = ['individual', 'company', 'institution'] as const;
export type ContractPartyKind = typeof CONTRACT_PARTY_KINDS[number];
export const CONTRACT_SERIES = ['PR', 'BI', 'IN', 'PA', 'DDD'] as const;
export type ContractSeries = typeof CONTRACT_SERIES[number];

export type ContractPartySnapshot = {
  party_kind: ContractPartyKind;
  party_label: string;
  party_email: string | null;
};

export type ContractCounterparty = ContractPartySnapshot & {
  counterparty_id: string;
  created_at: string;
};

type ContractAgreementLinks = {
  session_reservation_id: string | null;
  customer_entitlement_id: string | null;
  staffing_realization_id: string | null;
};

export type ContractAgreementDetails = ContractPartySnapshot & ContractAgreementLinks & {
  counterparty_id: string | null;
  contract_date: string;
};

export type ContractAgreementData = ContractAgreementDetails & {
  values: ContractValues;
  catalog_terms: null;
};

export type ContractAgreementUpload = {
  operation_id: string;
  document_id: string | null;
  expected_version_id: string | null;
  data: ContractAgreementData;
};

export type ContractUploadState = {
  operationId: string;
  documentId: string | null;
  expectedVersionId: string | null;
  artifactKind: 'agreement';
  templateId: string;
  templateRevision: number;
  templateSha256: string;
  series: ContractSeries;
  contractDate: string;
  contractNumber: string;
  storagePath: string;
  pdfSha256: string | null;
  sizeBytes: number | null;
  status: 'allocated' | 'prepared' | 'cancelled' | 'registered';
  versionId: string | null;
};

type ContractVersion = {
  document_id: string;
  template_id: string;
  counterparty_id: string;
  version_id: string;
  version_number: number;
};

type ContractDocument = ContractVersion & {
  created_at: string;
  download_filename: string;
};

export type ContractAgreementReceipt = ContractDocument & {
  contract_number: string;
  artifact_id: string;
  artifact_kind: 'agreement';
  registered_at: string;
};

export type ContractAgreementEdit = ContractVersion & ContractPartySnapshot & ContractAgreementLinks & {
  template_revision: number;
  template_sha256: string;
  configuration: ContractTemplateConfiguration;
  contract_number: string;
  series: ContractSeries;
  contract_date: string;
  values: ContractValues;
  catalog_snapshot: Readonly<Record<string, unknown>> | null;
};

export type ContractArchivedAgreement = ContractDocument & ContractPartySnapshot & ContractAgreementLinks & {
  template_family: string;
  pdf_sha256: string;
  size_bytes: number;
  contract_number: string | null;
  version_created_at: string;
  contract_date: string | null;
  series: ContractSeries | null;
  can_edit: boolean;
  signed_artifact_id: string | null;
  signed_at: string | null;
  signed_download_filename: string | null;
};
