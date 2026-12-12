import {
  CONTRACT_AGREEMENT_FILENAME, CONTRACT_PDF_SHA256, CONTRACT_TEMPLATE_PDF_MAX_BYTES,
} from '../../configs/client-contracts.config.ts';
import {
  CONTRACT_PARTY_KINDS, CONTRACT_SERIES, type ContractAgreementReceipt, type ContractAgreementUpload,
  type ContractSeries, type ContractUploadState,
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

export function isAgreementUpload(value: unknown): value is ContractAgreementUpload {
  if (!isRecord(value) || !exactKeys(value, ['operation_id', 'document_id', 'expected_version_id', 'data'])) return false;
  const { operation_id, document_id, expected_version_id, data } = value;
  if (!isId(operation_id) || !(document_id === null ? expected_version_id === null :
    isId(document_id) && isId(expected_version_id) && document_id !== operation_id && expected_version_id !== operation_id)) return false;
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
  const { operationId, documentId, expectedVersionId, status, versionId, pdfSha256, sizeBytes, templateSha256, contractDate } = value;
  const series = CONTRACT_SERIES.find((item) => item === value['series']);
  if (!series || !isValidIsoDate(contractDate) || !isContractNumber(value['contractNumber']) ||
    !matchesContractNumber(value['contractNumber'], series, contractDate) || !isId(operationId) ||
    !isId(value['templateId']) || !integerBetween(value['templateRevision'], 1, Number.MAX_SAFE_INTEGER) ||
    typeof templateSha256 !== 'string' || !CONTRACT_PDF_SHA256.test(templateSha256) ||
    value['artifactKind'] !== 'agreement' || value['storagePath'] !== 'agreements/' + operationId + '.pdf') return false;
  const registered = status === 'registered';
  if (versionId !== (registered ? operationId : null)) return false;
  if (expectedVersionId === null) {
    if (documentId !== (registered ? operationId : null)) return false;
  } else if (!isId(documentId) || !isId(expectedVersionId) || documentId === operationId || expectedVersionId === operationId ||
    !(registered || status === 'prepared')) return false;
  if (status === 'allocated') return pdfSha256 === null && sizeBytes === null;
  if (status === 'cancelled' && pdfSha256 === null) return sizeBytes === null;
  return (registered || status === 'prepared' || status === 'cancelled') && typeof pdfSha256 === 'string' &&
    CONTRACT_PDF_SHA256.test(pdfSha256) && integerBetween(sizeBytes, 1, CONTRACT_TEMPLATE_PDF_MAX_BYTES);
}

export function isAgreementReceipt(value: unknown): value is ContractAgreementReceipt {
  if (!isRecord(value) || !exactKeys(value, [
    'document_id', 'template_id', 'counterparty_id', 'created_at', 'contract_number', 'version_id', 'version_number',
    'artifact_id', 'artifact_kind', 'download_filename', 'registered_at',
  ])) return false;
  const { document_id, version_id, version_number, download_filename, created_at, registered_at } = value;
  return isId(document_id) && isId(value['template_id']) && isId(value['counterparty_id']) && isId(version_id) &&
    value['artifact_id'] === version_id && value['artifact_kind'] === 'agreement' && isContractNumber(value['contract_number']) &&
    integerBetween(version_number, 1, Number.MAX_SAFE_INTEGER) && (version_number === 1) === (document_id === version_id) &&
    typeof download_filename === 'string' && CONTRACT_AGREEMENT_FILENAME.test(download_filename) &&
    typeof created_at === 'string' && Number.isFinite(Date.parse(created_at)) &&
    typeof registered_at === 'string' && Number.isFinite(Date.parse(registered_at));
}
