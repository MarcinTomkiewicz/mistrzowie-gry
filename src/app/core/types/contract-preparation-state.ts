import type {
  ContractAgreementEdit,
  ContractAgreementReceipt,
} from './contract-agreement';
import type { ContractCatalogContext } from './contract-catalog-context';
import type {
  ContractFormSection,
  ContractSectionError,
} from './contract-form-sections';
import type {
  ContractPdfFieldError,
  ContractPdfFillResult,
  VerifiedContractTemplate,
} from './contract-pdf';
import type {
  ContractField,
  ContractFormSubmission,
  ContractGroup,
  ContractValueIssue,
} from './contract-template-configuration';

export type ContractPreparationLoadState =
  | { status: 'idle' | 'loading' | 'invalid-configuration' }
  | {
      status: 'linked';
      context: ContractCatalogContext;
      groups: (ContractGroup & Pick<ContractField, 'required'>)[];
    }
  | {
      status: 'ready';
      context: ContractCatalogContext | null;
      snapshot: VerifiedContractTemplate;
      edit: ContractAgreementEdit | null;
      sections: readonly ContractFormSection[];
    }
  | {
      status: 'sections-failed';
      context: ContractCatalogContext | null;
      snapshot: VerifiedContractTemplate;
      edit: ContractAgreementEdit | null;
      error: ContractSectionError;
    }
  | {
      status: 'load-failed';
      accessError: 'sessionExpired' | 'accessDenied' | null;
    };

export type ContractGenerationState =
  | { status: 'idle' | 'generating' | 'missing-data' }
  | { status: 'failed'; error: 'generationFailed' | 'previewFailed' }
  | Extract<ContractPdfFillResult, { status: 'invalid-layout' }>
  | {
      status: 'invalid-fields';
      errors: readonly (ContractPdfFieldError & { label: string })[];
    }
  | {
      status: 'invalid-values';
      issues: readonly (ContractValueIssue & { label: string })[];
    }
  | (ContractFormSubmission & {
      status: 'filled';
      context: ContractCatalogContext | null;
      pdf: Blob;
      snapshot: VerifiedContractTemplate;
    });

export type ContractAgreementSaveState =
  | { status: 'idle' | 'saving' | 'cancelling' }
  | { status: 'saved'; receipt: ContractAgreementReceipt; pdf: Blob }
  | {
      status: 'failed';
      error:
        | 'sessionExpired'
        | 'accessDenied'
        | 'saveInvalid'
        | 'resourceMissing'
        | 'saveRejected'
        | 'reloadRequired'
        | 'reconcile'
        | 'renderFailed'
        | 'uploadFailed'
        | 'receiptPending';
      recovery: 'correct' | 'renew' | 'reload' | 'reconcile';
      retry: boolean;
      cancel: boolean;
      cancelError?: 'sessionExpired' | 'accessDenied' | 'cancelFailed';
    };
