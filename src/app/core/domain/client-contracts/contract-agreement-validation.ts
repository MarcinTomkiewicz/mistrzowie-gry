import {
  CONTRACT_AGREEMENT_FILENAME, CONTRACT_PDF_SHA256, CONTRACT_SIGNED_AGREEMENT_FILENAME, CONTRACT_TEMPLATE_PDF_MAX_BYTES,
} from '../../configs/client-contracts.config.ts';
import {
  CONTRACT_PARTY_KINDS, CONTRACT_SERIES, type ContractAgreementUpload, type ContractPdfUpload,
  type ContractSeries, type ContractUploadReceipt, type ContractUploadState, type ContractVersionTarget,
} from '../../types/contract-agreement.ts';
import type { ContractField, ContractValues } from '../../types/contract-template-configuration.ts';
import { isValidIsoDate } from '../../utils/date.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { integerBetween } from './contract-shape.ts';
import { isContractLabel } from './contract-template-validation.ts';
import { isContractValuesShape } from './contract-values.ts';

const idPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const numberPattern = /^(PR|BI|IN|PA|DDD)-(?!000)\d{3}\/(?!0000)\d{4}$/u;

function isId(value: unknown): value is string {
  return typeof value === 'string' && idPattern.test(value) && value !== '00000000-0000-0000-0000-000000000000';
}

export function isContractNumber(value: unknown): value is string {
  return typeof value === 'string' && numberPattern.test(value);
}

export function matchesContractNumber(number: string, series: ContractSeries, date: string): boolean {
  return isContractNumber(number) && number.startsWith(series + '-') && number.endsWith('/' + date.slice(0, 4));
}

export function agreementDateField(fields: readonly ContractField[]): ContractField | undefined {
  return fields.find((field) => field.groupId === undefined && field.id === 'contractDate' && field.kind === 'date');
}

export function matchesAgreementDate(fields: readonly ContractField[], values: ContractValues, date: string): boolean {
  const field = agreementDateField(fields);
  return isValidIsoDate(date) && (!field || values[field.id] === date);
}

export function isContractEmail(value: unknown): value is string {
  return typeof value === 'string' && value === value.trim() && !/\p{Cc}/u.test(value) &&
    [...value].length >= 3 && [...value].length <= 254;
}

export function isAgreementFilename(name: string): boolean {
  return name.trim() === name && !/[/\\\p{Cc}]/u.test(name) && name.toLowerCase().endsWith('.pdf');
}

function isVersionTarget(operation: unknown, document: unknown, version: unknown): boolean {
  return isId(operation) && isId(document) && isId(version) && operation !== document && operation !== version;
}

export function isSignedAgreementUpload(value: unknown): value is ContractVersionTarget {
  return isRecord(value) && exactKeys(value, ['operation_id', 'document_id', 'expected_version_id']) &&
    isVersionTarget(value['operation_id'], value['document_id'], value['expected_version_id']);
}

export function isAgreementUpload(value: unknown): value is ContractAgreementUpload {
  if (!isRecord(value) || !exactKeys(value, ['operation_id', 'document_id', 'expected_version_id', 'data'])) return false;
  const { operation_id, document_id, expected_version_id, data } = value;
  if (document_id === null ? !isId(operation_id) || expected_version_id !== null :
    !isVersionTarget(operation_id, document_id, expected_version_id)) return false;
  if (!isRecord(data) || !exactKeys(data, [
    'counterparty_id', 'party_kind', 'party_label', 'party_email', 'session_reservation_id', 'customer_entitlement_id',
    'staffing_realization_id', 'contract_date', 'values', 'catalog_terms',
  ])) return false;
  const links = [data['session_reservation_id'], data['customer_entitlement_id'], data['staffing_realization_id']];
  const values = data['values'];
  return (data['counterparty_id'] === null ? document_id === null : isId(data['counterparty_id'])) &&
    CONTRACT_PARTY_KINDS.some((kind) => kind === data['party_kind']) && isContractLabel(data['party_label']) &&
    (data['party_email'] === null || isContractEmail(data['party_email'])) &&
    links.every((link) => link === null || isId(link)) && links.filter(Boolean).length <= 1 &&
    (document_id !== null || (links[0] === null && links[1] === null)) &&
    data['catalog_terms'] === null && isValidIsoDate(data['contract_date']) && isContractValuesShape(values);
}

export function isContractUploadState(value: unknown): value is ContractUploadState {
  if (!isRecord(value) || !exactKeys(value, [
    'operationId', 'documentId', 'expectedVersionId', 'artifactKind', 'templateId', 'templateRevision', 'templateSha256',
    'series', 'contractDate', 'contractNumber', 'storagePath', 'pdfSha256', 'sizeBytes', 'status', 'versionId',
  ])) return false;
  const { operationId, documentId, expectedVersionId, artifactKind, status, versionId, pdfSha256, sizeBytes,
    templateSha256, templateRevision, contractNumber, contractDate, storagePath } = value;
  if (!isId(operationId) || !isId(value['templateId']) || storagePath !== 'agreements/' + operationId + '.pdf') return false;
  const signed = artifactKind === 'signed';
  if (!signed && artifactKind !== 'agreement') return false;
  if (signed && contractNumber === null) {
    if (templateRevision !== null || templateSha256 !== null || value['series'] !== null || contractDate !== null) return false;
  } else {
    const series = CONTRACT_SERIES.find((item) => item === value['series']);
    if (!series || !isValidIsoDate(contractDate) || !isContractNumber(contractNumber) ||
      !matchesContractNumber(contractNumber, series, contractDate) || !integerBetween(templateRevision, 1, Number.MAX_SAFE_INTEGER) ||
      typeof templateSha256 !== 'string' || !CONTRACT_PDF_SHA256.test(templateSha256)) return false;
  }

  const registered = status === 'registered';
  const committedVersion = signed ? expectedVersionId : operationId;
  if (versionId !== (registered ? committedVersion : null)) return false;
  if (!signed && expectedVersionId === null) {
    if (documentId !== (registered ? operationId : null)) return false;
    if (status === 'allocated') return pdfSha256 === null && sizeBytes === null;
    if (status === 'cancelled' && pdfSha256 === null) return sizeBytes === null;
  } else if (!isVersionTarget(operationId, documentId, expectedVersionId) || !(registered || status === 'prepared')) return false;
  return (registered || status === 'prepared' || status === 'cancelled') && typeof pdfSha256 === 'string' &&
    CONTRACT_PDF_SHA256.test(pdfSha256) && integerBetween(sizeBytes, 1, CONTRACT_TEMPLATE_PDF_MAX_BYTES);
}

export function isAgreementReceipt(value: unknown): value is ContractUploadReceipt {
  if (!isRecord(value) || !exactKeys(value, [
    'document_id', 'template_id', 'counterparty_id', 'created_at', 'contract_number', 'version_id', 'version_number',
    'artifact_id', 'artifact_kind', 'download_filename', 'registered_at',
  ])) return false;
  const { document_id, version_id, version_number, download_filename, created_at, registered_at,
    artifact_kind, artifact_id, contract_number } = value;
  if (!isId(document_id) || !isId(value['template_id']) || !isId(value['counterparty_id']) || !isId(version_id) ||
    !integerBetween(version_number, 1, Number.MAX_SAFE_INTEGER) || (version_number === 1) !== (document_id === version_id) ||
    typeof download_filename !== 'string' || typeof created_at !== 'string' || !Number.isFinite(Date.parse(created_at)) ||
    typeof registered_at !== 'string' || !Number.isFinite(Date.parse(registered_at))) return false;
  if (artifact_kind === 'signed') {
    return isVersionTarget(artifact_id, document_id, version_id) && (contract_number === null || isContractNumber(contract_number)) &&
      CONTRACT_SIGNED_AGREEMENT_FILENAME.test(download_filename);
  }
  return artifact_kind === 'agreement' && artifact_id === version_id && isContractNumber(contract_number) &&
    CONTRACT_AGREEMENT_FILENAME.test(download_filename);
}

export function matchesAgreementReceipt(receipt: ContractUploadReceipt, upload: ContractPdfUpload): boolean {
  const { operation_id, document_id, expected_version_id } = upload.operation;
  if (receipt.artifact_kind !== upload.kind || receipt.artifact_id !== operation_id ||
    receipt.document_id !== (document_id ?? operation_id)) return false;
  if (upload.kind === 'signed') return receipt.version_id === expected_version_id;
  const party = upload.operation.data.counterparty_id;
  return receipt.version_id === operation_id && (party === null || receipt.counterparty_id === party);
}
