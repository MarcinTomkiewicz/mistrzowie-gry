export const CONTRACT_PARTY_KINDS = ['individual', 'institution'] as const;
export type ContractPartyKind = typeof CONTRACT_PARTY_KINDS[number];

export type ContractPartySnapshot = {
  party_kind: ContractPartyKind;
  party_label: string;
  party_email: string | null;
};

export type ContractCounterparty = ContractPartySnapshot & {
  counterparty_id: string;
  created_at: string;
};

export type ContractAgreementMetadata = ContractPartySnapshot & {
  template_id: string;
  counterparty_id: string | null;
  session_reservation_id: string | null;
  customer_entitlement_id: string | null;
  staffing_realization_id: string | null;
};

export type ContractAgreementFilename = {
  download_filename: string;
};

export type ContractAgreementReceipt = ContractAgreementFilename & {
  document_id: string;
  template_id: string;
  counterparty_id: string;
  created_at: string;
};
