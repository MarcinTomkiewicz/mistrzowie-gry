import type { ContractFormSection, ContractSectionError } from './contract-form-sections';
import type { ContractPdfFieldError, ContractPdfFillResult, VerifiedContractTemplate } from './contract-pdf';
import type { ContractValueIssue } from './contract-template-configuration';

export type ContractPreparationLoadState =
  | { status: 'idle' | 'loading' | 'no-active-template' | 'invalid-configuration' }
  | { status: 'ready'; snapshot: VerifiedContractTemplate; sections: readonly ContractFormSection[] }
  | { status: 'sections-failed'; snapshot: VerifiedContractTemplate; error: ContractSectionError }
  | { status: 'load-failed'; accessError: 'sessionExpired' | 'accessDenied' | null };

export type ContractGenerationState =
  | { status: 'idle' | 'generating' | 'missing-data' }
  | { status: 'failed'; error: 'generationFailed' | 'previewFailed' }
  | Extract<ContractPdfFillResult, { status: 'invalid-layout' }>
  | { status: 'invalid-fields'; errors: readonly (ContractPdfFieldError & { label: string })[] }
  | { status: 'invalid-values'; issues: readonly (ContractValueIssue & { label: string })[] }
  | { status: 'filled'; pdf: Blob; snapshot: VerifiedContractTemplate };

export type ContractAgreementSaveState =
  | { status: 'idle' | 'saving' }
  | { status: 'saved'; filename: string }
  | { status: 'unknown'; requestId: string | null; partyLabel: string }
  | { status: 'failed'; error: 'sessionExpired' | 'accessDenied' | 'saveFailed' | 'saveConflict' | 'saveNotFound' | 'saveInvalid' };
