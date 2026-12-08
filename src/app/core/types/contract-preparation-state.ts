import type { ContractPdfFieldError, ContractPdfFillResult, ContractTemplateLoadResult, VerifiedContractTemplate } from './contract-pdf';
import type { ContractValueIssue } from './contract-template-configuration';

export type ContractPreparationLoadState =
  | ContractTemplateLoadResult
  | { status: 'idle' | 'loading' }
  | { status: 'load-failed'; accessError: 'sessionExpired' | 'accessDenied' | null };

export type ContractGenerationState =
  | { status: 'idle' | 'generating' | 'failed' | 'missing-data' }
  | Extract<ContractPdfFillResult, { status: 'invalid-layout' }>
  | { status: 'invalid-fields'; errors: readonly (ContractPdfFieldError & { label: string })[] }
  | { status: 'invalid-values'; issues: readonly (ContractValueIssue & { label: string })[] }
  | { status: 'filled'; pdf: Blob; snapshot: VerifiedContractTemplate };

export type ContractAgreementSaveState =
  | { status: 'idle' | 'saving' }
  | { status: 'saved'; filename: string }
  | { status: 'unknown'; requestId: string | null; partyLabel: string }
  | { status: 'failed'; error: 'sessionExpired' | 'accessDenied' | 'saveFailed' | 'saveConflict' | 'saveNotFound' | 'saveInvalid' };
