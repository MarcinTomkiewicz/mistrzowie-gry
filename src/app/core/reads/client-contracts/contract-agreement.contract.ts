import { CONTRACT_AGREEMENT_PDF_PATH_PREFIX, CONTRACT_PDF_SIGNED_PREFIX } from '../../configs/admin-contract-templates.config';
import { CONTRACT_AGREEMENT_FILENAME, CONTRACT_AGREEMENT_STORAGE_PATH } from '../../configs/client-contracts.config';
import { isContractLabel } from '../../domain/client-contracts/contract-template-validation';
import {
  CONTRACT_PARTY_KINDS, type ContractAgreementReceipt, type ContractArchivedAgreement, type ContractCounterparty, type ContractPartySnapshot,
} from '../../types/contract-agreement';
import type { EdgeReader } from '../../types/edge-contract';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, createEdgeNullableReader,
  readEdgeNonBlankString, readEdgePositiveInteger, readEdgeString, readEdgeTimestamp, readEdgeUuid,
} from '../../utils/edge-contract';
import { parsePrivatePdfUrl } from '../../utils/private-pdf';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { readFamilyKey, readSha } from './admin-contract-templates.contract';

function readCanonicalFilename(value: unknown, path: string): string {
  const name = readEdgeString(value, path);
  assertEdgeContract(CONTRACT_AGREEMENT_FILENAME.test(name), path, 'a canonical agreement filename');
  return name;
}

const receipt = {
  download_filename: readCanonicalFilename,
  document_id: readEdgeUuid,
  template_id: readEdgeUuid,
  counterparty_id: readEdgeUuid,
  created_at: readEdgeTimestamp,
} satisfies { [Key in keyof ContractAgreementReceipt]: EdgeReader<ContractAgreementReceipt[Key]> };

const partySnapshot = {
  party_kind: createEdgeLiteralReader(CONTRACT_PARTY_KINDS),
  party_label: (value: unknown, path: string): string => {
    assertEdgeContract(isContractLabel(value), path, 'a contract party label');
    return value;
  },
  party_email: createEdgeNullableReader(readEdgeString),
} satisfies { [Key in keyof ContractPartySnapshot]: EdgeReader<ContractPartySnapshot[Key]> };

export const readAgreementFilename = createStrictEdgeObjectReader({ download_filename: readCanonicalFilename });
export const readAgreementReceipt = createStrictEdgeObjectReader(receipt);

export const readContractCounterparties = createEdgeArrayReader(createStrictEdgeObjectReader({
  ...partySnapshot,
  counterparty_id: readEdgeUuid,
  created_at: readEdgeTimestamp,
} satisfies { [Key in keyof ContractCounterparty]: EdgeReader<ContractCounterparty[Key]> }));

const readNullableUuid = createEdgeNullableReader(readEdgeUuid);
const readArchivedAgreement = createStrictEdgeObjectReader({
  ...receipt,
  ...partySnapshot,
  template_family: readFamilyKey,
  session_reservation_id: readNullableUuid,
  customer_entitlement_id: readNullableUuid,
  staffing_realization_id: readNullableUuid,
  pdf_sha256: readSha,
  size_bytes: readEdgePositiveInteger,
} satisfies { [Key in keyof ContractArchivedAgreement]: EdgeReader<ContractArchivedAgreement[Key]> });

export const readArchivedAgreements = createEdgeArrayReader((value, path): ContractArchivedAgreement => {
  const row = readArchivedAgreement(value, path);
  assertEdgeContract([row.session_reservation_id, row.customer_entitlement_id, row.staffing_realization_id]
    .filter((id) => id !== null).length <= 1, path, 'at most one operational link');
  return row;
});

export const readAgreementDownload = createStrictEdgeObjectReader({
  url: (value: unknown, path: string): string => {
    const url = parsePrivatePdfUrl(readEdgeNonBlankString(value, path), CONTRACT_AGREEMENT_PDF_PATH_PREFIX);
    assertEdgeContract(url !== null && CONTRACT_AGREEMENT_STORAGE_PATH.test(url.pathname.slice(CONTRACT_PDF_SIGNED_PREFIX.length)),
      path, 'a signed agreement PDF URL');
    return url.href;
  },
  filename: readCanonicalFilename,
});
