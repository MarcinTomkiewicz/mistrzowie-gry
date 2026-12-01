import { isContractLabel } from '../../domain/client-contracts/contract-template-validation';
import {
  CONTRACT_PARTY_KINDS, type ContractAgreementFilename, type ContractAgreementReceipt, type ContractCounterparty,
} from '../../types/contract-agreement';
import type { EdgeReader } from '../../types/edge-contract';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, createEdgeNullableReader,
  readEdgeString, readEdgeTimestamp, readEdgeUuid,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';

const filename = {
  download_filename: (value: unknown, path: string): string => {
    const name = readEdgeString(value, path);
    assertEdgeContract(/^[^/\\\p{Cc}]+ - umowa - \d{2}\.\d{2}\.\d{4}\.pdf$/u.test(name),
      path, 'a canonical agreement filename');
    return name;
  },
} satisfies { [Key in keyof ContractAgreementFilename]: EdgeReader<ContractAgreementFilename[Key]> };

export const readAgreementFilename = createStrictEdgeObjectReader(filename);
export const readAgreementReceipt = createStrictEdgeObjectReader({
  ...filename,
  document_id: readEdgeUuid,
  template_id: readEdgeUuid,
  counterparty_id: readEdgeUuid,
  created_at: readEdgeTimestamp,
} satisfies { [Key in keyof ContractAgreementReceipt]: EdgeReader<ContractAgreementReceipt[Key]> });

export const readContractCounterparties = createEdgeArrayReader(createStrictEdgeObjectReader({
  counterparty_id: readEdgeUuid,
  party_kind: createEdgeLiteralReader(CONTRACT_PARTY_KINDS),
  party_label: (value: unknown, path: string): string => {
    assertEdgeContract(isContractLabel(value), path, 'a contract party label');
    return value;
  },
  party_email: createEdgeNullableReader(readEdgeString),
  created_at: readEdgeTimestamp,
} satisfies { [Key in keyof ContractCounterparty]: EdgeReader<ContractCounterparty[Key]> }));
