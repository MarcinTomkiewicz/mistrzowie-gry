import type {
  ContractCatalogContext,
  ContractCatalogContextRequest,
} from '../../../src/app/core/types/contract-catalog-context.ts';
import type { ContractCatalogTermsRequest } from '../../../src/app/core/types/contract-catalog-request.ts';
import type { ContractCatalogTerms } from '../../../src/app/core/types/contract-catalog-terms.ts';
import type {
  ContractFamilyContexts,
  ContractFamilyContextWrite,
  SavedContractFamilyContext,
} from '../../../src/app/core/types/contract-family-context.ts';
import type {
  ContractConfiguration,
  ContractFamily,
  ContractTemplate,
} from '../../../src/app/core/types/contract-template.ts';
import type {
  ConfigurationMode,
  ContractPage,
  ContractTemplateConfiguration,
} from '../../../src/app/core/types/contract-template-configuration.ts';
import type {
  ContractAgreementData,
  ContractPdfUpload,
  ContractUploadReceipt,
  ContractUploadState,
  ContractArchivedAgreement,
  ContractArtifact,
  ContractCounterparty,
} from '../../../src/app/core/types/contract-agreement.ts';

export const CLIENT_CONTRACTS_BUCKET = 'client-contracts';

export const RPC = {
  listFamilies: 'list_admin_contract_families',
  listFamilyContexts: 'list_admin_contract_family_contexts',
  getCatalogContext: 'get_admin_contract_catalog_context',
  resolveCatalogTerms: 'resolve_admin_contract_catalog_terms',
  saveFamilyContext: 'save_admin_contract_family_context',
  createFamily: 'create_admin_contract_family',
  renameFamily: 'rename_admin_contract_family',
  deleteFamily: 'delete_admin_contract_family',
  getTemplateConfiguration: 'get_admin_contract_template_configuration',
  saveTemplateConfiguration: 'save_admin_contract_template_configuration',
  copyTemplateConfiguration: 'copy_admin_contract_template_configuration',
  reassignTemplate: 'reassign_admin_contract_template',
  registerTemplate: 'register_admin_contract_template',
  approveTemplate: 'approve_admin_contract_template',
  listTemplates: 'list_admin_contract_templates',
  listAgreements: 'list_admin_client_contracts',
  deleteTemplate: 'delete_admin_contract_template',
  getFile: 'get_admin_contract_file',
  listCounterparties: 'list_admin_contract_counterparties',
  prepareAgreement: 'prepare_admin_client_contract_upload',
  registerAgreement: 'register_admin_client_contract',
} as const;

type PdfMetadata = {
  pdf_sha256: string;
  size_bytes: number;
};

export type StoredPdfArgs = {
  p_storage_path: string;
  p_pdf_sha256: string;
  p_size_bytes: number;
  p_original_filename: string;
};

type AgreementSeal = Pick<StoredPdfArgs, 'p_pdf_sha256' | 'p_size_bytes'> & {
  p_operation_id: string;
};

type TemplateState = Pick<
  ContractTemplate,
  'template_id' | 'family' | 'status'
>;

export type ContractFileLocation = {
  template_id: string;
  bucket_id: string;
  storage_path: string;
};

type Rpc<Args, Row> = { Args: Args; Returns: Row[] };

type FamilyIdentity = Pick<ContractFamily, 'family' | 'family_id'>;
type FamilyExpectationArgs = {
  p_family: string;
  p_expected_family_id: string;
  p_expected_label: string;
};
type RevisionArgs = {
  p_template_id: string;
  p_pdf_sha256: string;
  p_expected_revision: number;
};

export type ClientContractsDatabase = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: {
      [RPC.listFamilies]: Rpc<never, ContractFamily>;
      [RPC.listFamilyContexts]: {
        Args: never;
        Returns: ContractFamilyContexts;
      };
      [RPC.getCatalogContext]: {
        Args: {
          [
            K in keyof ContractCatalogContextRequest as `p_${K}`
          ]: ContractCatalogContextRequest[K];
        };
        Returns: ContractCatalogContext;
      };
      [RPC.resolveCatalogTerms]: {
        Args: { p_template_id: string; p_request: ContractCatalogTermsRequest };
        Returns: ContractCatalogTerms;
      };
      [RPC.saveFamilyContext]: {
        Args: {
          [
            K in keyof ContractFamilyContextWrite as `p_${K}`
          ]: ContractFamilyContextWrite[K];
        };
        Returns: SavedContractFamilyContext;
      };
      [RPC.createFamily]: Rpc<
        { p_family: string; p_label: string },
        ContractFamily
      >;
      [RPC.renameFamily]: Rpc<
        FamilyExpectationArgs & { p_label: string },
        ContractFamily
      >;
      [RPC.deleteFamily]: Rpc<FamilyExpectationArgs, FamilyIdentity>;
      [RPC.getTemplateConfiguration]: Rpc<
        { p_template_id: string; p_mode: ConfigurationMode },
        ContractConfiguration
      >;
      [RPC.saveTemplateConfiguration]: Rpc<
        RevisionArgs & { p_configuration: ContractTemplateConfiguration },
        ContractConfiguration
      >;
      [RPC.copyTemplateConfiguration]: Rpc<
        RevisionArgs & {
          p_source_template_id: string;
          p_source_revision: number;
          p_pages: ContractPage[];
        },
        ContractConfiguration
      >;
      [RPC.reassignTemplate]: Rpc<
        RevisionArgs & {
          p_expected_family: string;
          p_target_family: string;
          p_target_family_id: string;
        },
        ContractConfiguration
      >;
      [RPC.registerTemplate]: Rpc<
        StoredPdfArgs & { p_family: string; p_expected_family_id: string },
        TemplateState
      >;
      [RPC.approveTemplate]: Rpc<
        RevisionArgs & { p_confirm_preview: boolean },
        TemplateState
      >;
      [RPC.listTemplates]: Rpc<never, ContractTemplate>;
      [RPC.listAgreements]: Rpc<never, ContractArchivedAgreement>;
      [RPC.listCounterparties]: Rpc<never, ContractCounterparty>;
      [RPC.prepareAgreement]: {
        Args: AgreementSeal & {
          p_document_id: string | null;
          p_expected_version_id: string | null;
          p_kind: ContractPdfUpload['kind'];
        };
        Returns: ContractUploadState;
      };
      [RPC.registerAgreement]: {
        Args: AgreementSeal & {
          p_original_filename: string;
          p_data: ContractAgreementData | null;
        };
        Returns: ContractUploadReceipt;
      };
      [RPC.deleteTemplate]: Rpc<
        { p_template_id: string; p_confirm_active: boolean },
        ContractFileLocation & { already_deleted: boolean }
      >;
      [RPC.getFile]: Rpc<
        { p_artifact_type: ContractArtifact; p_artifact_id: string },
        ContractFileLocation &
          PdfMetadata & {
            original_filename: string;
            download_filename: string;
            contract_number: string | null;
          }
      >;
    };
  };
};
