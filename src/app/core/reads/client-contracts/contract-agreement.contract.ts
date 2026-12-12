import { CONTRACT_AGREEMENT_PDF_PATH_PREFIX, CONTRACT_PDF_SIGNED_PREFIX } from '../../configs/admin-contract-templates.config';
import {
  CONTRACT_AGREEMENT_FILENAME, CONTRACT_AGREEMENT_STORAGE_PATH, CONTRACT_SIGNED_AGREEMENT_FILENAME, CONTRACT_TEMPLATE_PDF_MAX_BYTES,
} from '../../configs/client-contracts.config';
import {
  isAgreementReceipt, isContractEmail, isContractNumber, isContractUploadState, matchesContractNumber,
} from '../../domain/client-contracts/contract-agreement-validation';
import { isContractConfiguration, isContractLabel } from '../../domain/client-contracts/contract-template-validation';
import { isContractValues } from '../../domain/client-contracts/contract-values';
import {
  CONTRACT_PARTY_KINDS, CONTRACT_SERIES, type ContractAgreementEdit, type ContractAgreementState,
  type ContractArchivedAgreement, type ContractCounterparty, type ContractPartySnapshot, type ContractUploadReceipt,
} from '../../types/contract-agreement';
import type { EdgeReader } from '../../types/edge-contract';
import { isValidIsoDate } from '../../utils/date';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, createEdgeNullableReader, readEdgeBoolean,
  readEdgeNonBlankString, readEdgeNullableTimestamp, readEdgePositiveInteger, readEdgeString, readEdgeTimestamp, readEdgeUuid,
} from '../../utils/edge-contract';
import { isRecord } from '../../utils/is-record';
import { parsePrivatePdfUrl } from '../../utils/private-pdf';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { readFamilyKey, readSha, readSignedTemplateUrl } from './admin-contract-templates.contract';

function readCanonicalFilename(value: unknown, path: string): string {
  const name = readEdgeString(value, path);
  assertEdgeContract(CONTRACT_AGREEMENT_FILENAME.test(name), path, 'a canonical agreement filename');
  return name;
}

function readSignedFilename(value: unknown, path: string): string {
  const name = readEdgeString(value, path);
  assertEdgeContract(CONTRACT_SIGNED_AGREEMENT_FILENAME.test(name), path, 'a canonical signed copy filename');
  return name;
}

function readNumber(value: unknown, path: string): string {
  assertEdgeContract(isContractNumber(value), path, 'a contract number');
  return value;
}

function readDate(value: unknown, path: string): string {
  assertEdgeContract(isValidIsoDate(value), path, 'an ISO contract date');
  return value;
}

export function readUploadState(value: unknown, path: string): ContractAgreementState {
  assertEdgeContract(isContractUploadState(value) && value.artifactKind === 'agreement', path, 'an unsigned agreement upload state');
  return value;
}

export function readAgreementReceipt(value: unknown, path: string): ContractUploadReceipt {
  assertEdgeContract(isAgreementReceipt(value), path, 'a registered agreement artifact');
  return value;
}

const partySnapshot = {
  party_kind: createEdgeLiteralReader(CONTRACT_PARTY_KINDS),
  party_label: (value: unknown, path: string): string => {
    assertEdgeContract(isContractLabel(value), path, 'a contract party label');
    return value;
  },
  party_email: createEdgeNullableReader((value, path) => {
    assertEdgeContract(isContractEmail(value), path, 'a contract email');
    return value;
  }),
} satisfies { [Key in keyof ContractPartySnapshot]: EdgeReader<ContractPartySnapshot[Key]> };

export const readContractCounterparties = createEdgeArrayReader(createStrictEdgeObjectReader({
  ...partySnapshot,
  counterparty_id: readEdgeUuid,
  created_at: readEdgeTimestamp,
} satisfies { [Key in keyof ContractCounterparty]: EdgeReader<ContractCounterparty[Key]> }));

const readNullableUuid = createEdgeNullableReader(readEdgeUuid);
const readSeries = createEdgeLiteralReader(CONTRACT_SERIES);
const version = {
  ...partySnapshot,
  document_id: readEdgeUuid,
  template_id: readEdgeUuid,
  counterparty_id: readEdgeUuid,
  version_id: readEdgeUuid,
  version_number: readEdgePositiveInteger,
  session_reservation_id: readNullableUuid,
  customer_entitlement_id: readNullableUuid,
  staffing_realization_id: readNullableUuid,
};

function checkLinks(row: ContractAgreementEdit | ContractArchivedAgreement, path: string): void {
  assertEdgeContract([row.session_reservation_id, row.customer_entitlement_id, row.staffing_realization_id]
    .filter((id) => id !== null).length <= 1, path, 'at most one operational link');
}

const readArchivedAgreement = createStrictEdgeObjectReader({
  ...version,
  download_filename: readCanonicalFilename,
  created_at: readEdgeTimestamp,
  template_family: readFamilyKey,
  pdf_sha256: readSha,
  size_bytes: readEdgePositiveInteger,
  contract_number: createEdgeNullableReader(readNumber),
  version_created_at: readEdgeTimestamp,
  contract_date: createEdgeNullableReader(readDate),
  series: createEdgeNullableReader(readSeries),
  can_edit: readEdgeBoolean,
  signed_artifact_id: readNullableUuid,
  signed_at: readEdgeNullableTimestamp,
  signed_download_filename: createEdgeNullableReader(readSignedFilename),
} satisfies { [Key in keyof ContractArchivedAgreement]: EdgeReader<ContractArchivedAgreement[Key]> });

const readArchive = createEdgeArrayReader((value, path): ContractArchivedAgreement => {
  const row = readArchivedAgreement(value, path);
  checkLinks(row, path);
  const signed = row.signed_artifact_id !== null;
  assertEdgeContract(signed === (row.signed_at !== null) && signed === (row.signed_download_filename !== null) &&
    (!signed || (row.signed_artifact_id !== row.document_id && row.signed_artifact_id !== row.version_id)) &&
    (!row.can_edit || (!signed && row.contract_number !== null)), path, 'consistent signing and edit permissions');
  assertEdgeContract(row.contract_number === null ? row.series === null && row.contract_date === null :
    row.series !== null && row.contract_date !== null && matchesContractNumber(row.contract_number, row.series, row.contract_date),
  path, 'consistent agreement numbering');
  return row;
});

export function readArchivedAgreements(value: unknown, path: string) {
  const rows = readArchive(value, path);
  assertEdgeContract(new Set(rows.map((row) => row.document_id)).size === rows.length, path, 'one row per document');
  return rows;
}

const readEdit = createStrictEdgeObjectReader({
  ...version,
  template_revision: readEdgePositiveInteger,
  template_sha256: readSha,
  configuration: (value, path) => {
    assertEdgeContract(isContractConfiguration(value), path, 'the pinned template configuration');
    return value;
  },
  contract_number: readNumber,
  series: readSeries,
  contract_date: readDate,
  values: (value: unknown) => value,
  catalog_snapshot: createEdgeNullableReader((value, path) => {
    assertEdgeContract(isRecord(value), path, 'a catalog snapshot');
    return value;
  }),
});

export function readAgreementEdit(value: unknown, path: string): ContractAgreementEdit {
  const row = readEdit(value, path);
  const values = row.values;
  assertEdgeContract(matchesContractNumber(row.contract_number, row.series, row.contract_date) &&
    isContractValues(values, row.configuration), path, 'the original series, year and all manual field values');
  const edit = { ...row, values };
  checkLinks(edit, path);
  return edit;
}

export const readAgreementTemplateDownload = createStrictEdgeObjectReader({
  url: readSignedTemplateUrl,
  filename: readEdgeNonBlankString,
  template_id: readEdgeUuid,
  contract_number: readNumber,
  pdf_sha256: readSha,
  size_bytes: readEdgePositiveInteger,
});

function readAgreementUrl(value: unknown, path: string): string {
  const url = parsePrivatePdfUrl(readEdgeNonBlankString(value, path), CONTRACT_AGREEMENT_PDF_PATH_PREFIX);
  assertEdgeContract(url !== null && CONTRACT_AGREEMENT_STORAGE_PATH.test(url.pathname.slice(CONTRACT_PDF_SIGNED_PREFIX.length)),
    path, 'a private agreement PDF URL');
  return url.href;
}

export const readAgreementDownload = createStrictEdgeObjectReader({
  url: readAgreementUrl,
  filename: readCanonicalFilename,
});

export const readSignedAgreementDownload = createStrictEdgeObjectReader({
  url: readAgreementUrl,
  filename: readSignedFilename,
  pdf_sha256: readSha,
  size_bytes: (value: unknown, path: string) => {
    const size = readEdgePositiveInteger(value, path);
    assertEdgeContract(size <= CONTRACT_TEMPLATE_PDF_MAX_BYTES, path, 'a PDF of at most 25 MiB');
    return size;
  },
});
