import type { ContractTemplateConfiguration, ContractValues } from './contract-template-configuration.ts';

export const CONTRACT_ARTIFACTS = ['template', 'active_template', 'agreement', 'agreement_template', 'agreement_version', 'signed_agreement'] as const;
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

export type ContractVersionTarget = {
  operation_id: string;
  document_id: string;
  expected_version_id: string;
};

export type ContractAgreementUpload = (ContractVersionTarget | {
  operation_id: string;
  document_id: null;
  expected_version_id: null;
}) & { data: ContractAgreementData };

export type ContractPdfUpload =
  | { kind: 'agreement'; operation: ContractAgreementUpload }
  | { kind: 'signed'; operation: ContractVersionTarget };

type UploadIdentity = {
  operationId: string;
  templateId: string;
  storagePath: string;
  versionId: string | null;
};

type NumberedSource = {
  templateRevision: number;
  templateSha256: string;
  series: ContractSeries;
  contractDate: string;
  contractNumber: string;
};

export type ContractAgreementState = UploadIdentity & NumberedSource & {
  artifactKind: 'agreement';
  documentId: string | null;
  expectedVersionId: string | null;
  pdfSha256: string | null;
  sizeBytes: number | null;
  status: 'allocated' | 'prepared' | 'cancelled' | 'registered';
};

export type ContractUploadState = ContractAgreementState | (UploadIdentity &
  (NumberedSource | { [Key in keyof NumberedSource]: null }) & {
    artifactKind: 'signed';
    documentId: string;
    expectedVersionId: string;
    pdfSha256: string;
    sizeBytes: number;
    status: 'prepared' | 'registered';
  });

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

type Registration = ContractDocument & {
  artifact_id: string;
  registered_at: string;
};

export type ContractAgreementReceipt = Registration & {
  artifact_kind: 'agreement';
  contract_number: string;
};

export type ContractUploadReceipt = ContractAgreementReceipt | (Registration & {
  artifact_kind: 'signed';
  contract_number: string | null;
});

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
