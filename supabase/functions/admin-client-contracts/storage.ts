import type { SupabaseClient } from "npm:@supabase/supabase-js@^2";
import {
  CONTRACT_AGREEMENT_FILENAME,
  CONTRACT_AGREEMENT_STORAGE_PATH,
  CONTRACT_FAMILY_KEY,
  CONTRACT_PDF_SHA256,
  CONTRACT_SIGNED_AGREEMENT_FILENAME,
  CONTRACT_TEMPLATE_PDF_MAX_BYTES,
} from "../../../src/app/core/configs/client-contracts.config.ts";
import {
  isAgreementReceipt, isContractNumber, isContractUploadState, matchesAgreementDate, matchesAgreementReceipt, matchesContractNumber,
} from "../../../src/app/core/domain/client-contracts/contract-agreement-validation.ts";
import { contractPdfSha256 } from "../../../src/app/core/domain/client-contracts/contract-pdf-digest.ts";
import { getConfigurationIssues, isContractConfiguration } from "../../../src/app/core/domain/client-contracts/contract-template-validation.ts";
import { contractSubmission, matchesContractValues, resolveContractValues } from "../../../src/app/core/domain/client-contracts/contract-values.ts";
import { integerBetween } from "../../../src/app/core/domain/client-contracts/contract-shape.ts";
import type { ContractAgreementData, ContractAgreementState, ContractArtifact } from "../../../src/app/core/types/contract-agreement.ts";

import {
  DocumentConflictError,
  DocumentContractError,
  DocumentPostCommitCleanupError,
  DocumentRequestError,
  DocumentRpcError,
  DocumentWriteOutcomeUnknownError,
  isConfirmedDocumentRpcRejection,
  readDocumentRpc,
  readSingleDocumentRpc,
  shouldCompensateDocumentRegistration,
} from "../_shared/document-api.ts";
import {
  isConfirmedDocumentUploadRejection,
  privatePdfStorage,
} from "../_shared/private-pdf-storage.ts";
import {
  CLIENT_CONTRACTS_BUCKET,
  type ClientContractsDatabase,
  type ContractFileLocation,
  RPC,
  type StoredPdfArgs,
} from "./contracts.ts";
import type { parseAgreementUploadRequest, parseTemplateUploadRequest } from "./requests.ts";

const { readPdfFile, uploadPdf, removeDocumentPaths, createDocumentDownload } =
  privatePdfStorage(CLIENT_CONTRACTS_BUCKET, CONTRACT_TEMPLATE_PDF_MAX_BYTES);
const TEMPLATE_PATH = new RegExp(
  String.raw`^templates/(?:${
    CONTRACT_FAMILY_KEY.source.slice(1, -1)
  })/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.pdf$`,
);

type ContractClient = SupabaseClient<ClientContractsDatabase>;
type TemplateUploadRequest = ReturnType<typeof parseTemplateUploadRequest>;

export async function storeTemplatePdf(
  client: ContractClient,
  storageClient: SupabaseClient,
  request: TemplateUploadRequest,
  requestId: string,
) {
  const path = `templates/${request.family}/${crypto.randomUUID()}.pdf`;
  const bytes = await readPdfFile(request.file);
  const metadata: StoredPdfArgs = {
    p_storage_path: path,
    p_pdf_sha256: await contractPdfSha256(bytes),
    p_size_bytes: bytes.byteLength,
    p_original_filename: request.file.name,
  };

  try {
    await uploadPdf(storageClient, path, bytes, requestId);
  } catch (error) {
    if (isConfirmedDocumentUploadRejection(error)) throw error;
    throw new DocumentWriteOutcomeUnknownError("UPLOAD_OUTCOME_UNKNOWN");
  }

  try {
    return await readSingleDocumentRpc(RPC.registerTemplate, client.rpc(RPC.registerTemplate, {
      ...metadata,
      p_family: request.family,
      p_expected_family_id: request.expectedFamilyId,
    }));
  } catch (error) {
    if (
      !shouldCompensateDocumentRegistration(error, {
        requestId,
        storagePath: path,
      })
    ) {
      throw new DocumentWriteOutcomeUnknownError(
        "REGISTRATION_OUTCOME_UNKNOWN",
      );
    }
    try {
      await removeDocumentPaths(storageClient, [path]);
    } catch {
      console.error(JSON.stringify({
        code: "UPLOAD_STORAGE_CLEANUP_FAILED",
        requestId,
        storagePath: path,
      }));
    }
    throw error;
  }
}

export async function registerAgreementPdf(
  client: ContractClient,
  storageClient: SupabaseClient,
  { file, upload }: ReturnType<typeof parseAgreementUploadRequest>,
  requestId: string,
) {
  const bytes = await readPdfFile(file);
  const { operation_id, document_id, expected_version_id } = upload.operation;
  const seal = { p_operation_id: operation_id, p_pdf_sha256: await contractPdfSha256(bytes), p_size_bytes: bytes.byteLength };
  const state = await readDocumentRpc(RPC.prepareAgreement, client.rpc(RPC.prepareAgreement, {
    ...seal, p_document_id: document_id, p_expected_version_id: expected_version_id, p_kind: upload.kind,
  })).catch(handleAgreementSourceError);
  if (!isContractUploadState(state) || (state.status !== "prepared" && state.status !== "registered") ||
    state.artifactKind !== upload.kind || state.operationId !== operation_id || state.expectedVersionId !== expected_version_id ||
    state.documentId !== (state.status === "registered" ? document_id ?? operation_id : document_id) ||
    state.pdfSha256 !== seal.p_pdf_sha256 || state.sizeBytes !== seal.p_size_bytes) throw new DocumentContractError();

  if (state.status === "prepared") {
    if (upload.kind === "agreement" && state.artifactKind === "agreement") {
      await validateAgreement(client, state, upload.operation.data);
    }
    try {
      await uploadPdf(storageClient, state.storagePath, bytes, requestId);
    } catch (error) {
      // A duplicate or a lost response may refer to a completed upload of this operation.
      const { data: stored } = await storageClient.storage.from(CLIENT_CONTRACTS_BUCKET).download(state.storagePath);
      if (!stored) {
        if (isConfirmedDocumentUploadRejection(error)) throw error;
        throw new DocumentWriteOutcomeUnknownError("UPLOAD_OUTCOME_UNKNOWN");
      }
      if (stored.type !== "application/pdf" || stored.size !== bytes.byteLength ||
        await contractPdfSha256(await stored.arrayBuffer()) !== seal.p_pdf_sha256) throw new DocumentConflictError();
    }
  }

  try {
    const receipt = await readDocumentRpc(RPC.registerAgreement, client.rpc(RPC.registerAgreement, {
      ...seal, p_original_filename: file.name, p_data: upload.kind === "signed" ? null : upload.operation.data,
    }));
    if (!isAgreementReceipt(receipt) || !matchesAgreementReceipt(receipt, upload) ||
      receipt.template_id !== state.templateId || receipt.contract_number !== state.contractNumber) throw new DocumentContractError();
    return receipt;
  } catch (error) {
    if (isConfirmedDocumentRpcRejection(error)) throw error;
    throw new DocumentWriteOutcomeUnknownError("REGISTRATION_OUTCOME_UNKNOWN");
  }
}

function handleAgreementSourceError(error: unknown): never {
  if (error instanceof DocumentRpcError && error.sqlState === "P0002") throw new DocumentConflictError();
  throw error;
}

async function validateAgreement(client: ContractClient, state: ContractAgreementState, data: ContractAgreementData) {
  const source = await readSingleDocumentRpc(RPC.getTemplateConfiguration, client.rpc(RPC.getTemplateConfiguration, {
    p_template_id: state.templateId, p_mode: state.expectedVersionId === null ? "generator" : "catalog",
  })).catch(handleAgreementSourceError);
  const config = source.configuration;
  if (source.template_id !== state.templateId || source.pdf_sha256 !== state.templateSha256 ||
    source.configuration_revision !== state.templateRevision || source.status === "staged" ||
    (state.expectedVersionId === null && source.status !== "active")) throw new DocumentConflictError();
  if (!isContractConfiguration(config) || getConfigurationIssues(config).length ||
    !matchesContractValues(data.values, config)) throw new DocumentRequestError();
  const resolved = resolveContractValues(config, data.values, state.contractNumber);
  const date = data.contract_date;
  if (resolved.issues.length || !matchesAgreementDate(config.fields, contractSubmission(resolved), date) ||
    (state.expectedVersionId === null ? date !== state.contractDate :
      !matchesContractNumber(state.contractNumber, state.series, date))) throw new DocumentRequestError();
}

export async function deleteContractTemplate(
  client: ContractClient,
  storageClient: SupabaseClient,
  templateId: string,
  confirmActive: boolean,
  requestId: string,
): Promise<{ template_id: string }> {
  let target;
  try {
    target = await readSingleDocumentRpc(
      RPC.deleteTemplate,
      client.rpc(RPC.deleteTemplate, {
        p_template_id: templateId,
        p_confirm_active: confirmActive,
      }),
    );
    if (
      target.template_id !== templateId || !isTemplateLocation(target) ||
      typeof target.already_deleted !== "boolean"
    ) {
      throw new DocumentContractError();
    }
  } catch (error) {
    if (isConfirmedDocumentRpcRejection(error)) throw error;
    const outcome = new DocumentWriteOutcomeUnknownError(
      "DELETE_OUTCOME_UNKNOWN",
    );
    console.error(
      JSON.stringify({ code: outcome.code, requestId, templateId }),
    );
    throw outcome;
  }

  try {
    await removeDocumentPaths(storageClient, [target.storage_path]);
  } catch {
    const failure = new DocumentPostCommitCleanupError();
    console.error(JSON.stringify({
      code: failure.code,
      requestId,
      templateId,
      storagePath: target.storage_path,
    }));
    throw failure;
  }
  return { template_id: templateId };
}

export async function getContractDownload(
  client: ContractClient,
  storageClient: SupabaseClient,
  artifactType: ContractArtifact,
  artifactId: string,
) {
  const file = await readSingleDocumentRpc(
    RPC.getFile,
    client.rpc(RPC.getFile, {
      p_artifact_type: artifactType,
      p_artifact_id: artifactId,
    }),
  );
  const filename = file.download_filename;
  if (typeof filename !== "string") throw new DocumentContractError();
  if (artifactType === "agreement" || artifactType === "agreement_version" || artifactType === "signed_agreement") {
    const signed = artifactType === "signed_agreement";
    const pattern = signed ? CONTRACT_SIGNED_AGREEMENT_FILENAME : CONTRACT_AGREEMENT_FILENAME;
    if (file.bucket_id !== CLIENT_CONTRACTS_BUCKET || typeof file.storage_path !== "string" ||
      !CONTRACT_AGREEMENT_STORAGE_PATH.test(file.storage_path) || !pattern.test(filename)) throw new DocumentContractError();
    if (signed && (typeof file.pdf_sha256 !== "string" || !CONTRACT_PDF_SHA256.test(file.pdf_sha256) ||
      !integerBetween(file.size_bytes, 1, CONTRACT_TEMPLATE_PDF_MAX_BYTES))) throw new DocumentContractError();
    const download = await createDocumentDownload(storageClient, file.storage_path, filename);
    return signed ? { ...download, pdf_sha256: file.pdf_sha256, size_bytes: file.size_bytes } : download;
  }
  if (artifactType === "agreement_template") {
    if (!isTemplateLocation(file) || !isContractNumber(file.contract_number)) throw new DocumentContractError();
    const download = await createDocumentDownload(storageClient, file.storage_path, safePdfFilename(filename));
    return {
      ...download, template_id: file.template_id, pdf_sha256: file.pdf_sha256,
      size_bytes: file.size_bytes, contract_number: file.contract_number,
    };
  }
  if (file.template_id !== artifactId || !isTemplateLocation(file)) throw new DocumentContractError();
  return await createDocumentDownload(storageClient, file.storage_path, safePdfFilename(filename));
}

function isTemplateLocation(file: ContractFileLocation): boolean {
  return file.bucket_id === CLIENT_CONTRACTS_BUCKET &&
    typeof file.storage_path === "string" &&
    TEMPLATE_PATH.test(file.storage_path);
}

function safePdfFilename(originalFilename: string): string {
  const stem = originalFilename.replace(/\.pdf$/i, "")
    .replace(/[łŁ]/g, (letter) => letter === "ł" ? "l" : "L")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9._ -]+/gi, "-")
    .slice(0, 200)
    .replace(/^[. -]+|[. -]+$/g, "");
  const reserved = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(stem);
  return `${reserved ? "_" : ""}${stem || "template"}.pdf`;
}
