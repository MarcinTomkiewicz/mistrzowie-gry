export type ContractFormSectionContext =
  | { mode: 'catalog' | 'generator'; document_id: null }
  | { mode: 'edit'; document_id: string };

export type ContractFormSectionMode = ContractFormSectionContext['mode'];
export type ContractSectionError =
  | 'sessionExpired' | 'accessDenied' | 'concurrentModification' | 'templateNotFound'
  | 'rejected' | 'invalidMetadata' | 'invalidResponse' | 'readFailed';

export type ContractFormSection = {
  readonly startFieldId: string;
  readonly title: string;
};

export type ContractFormSectionsState = {
  readonly templateId: string;
  readonly pdfSha256: string;
  readonly configurationRevision: number;
  readonly configurationMd5: string | null;
  readonly sectionsRevision: number;
  readonly sourceConfigurationRevision: number | null;
  readonly sourceConfigurationMd5: string | null;
  readonly state: 'absent' | 'current' | 'stale';
  readonly sections: readonly ContractFormSection[];
  readonly canEditSections: boolean;
};
