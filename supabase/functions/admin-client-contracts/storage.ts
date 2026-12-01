import type { SupabaseClient } from "npm:@supabase/supabase-js@^2";
import { CONTRACT_FAMILY_KEY, CONTRACT_TEMPLATE_PDF_MAX_BYTES } from "../../../src/app/core/configs/client-contracts.config.ts";
import type { ContractTemplateArtifact } from "../../../src/app/core/types/contract-template.ts";

import {
  DocumentContractError,
  DocumentPostCommitCleanupError,
  DocumentWriteOutcomeUnknownError,
  isConfirmedDocumentRpcRejection,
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
} from "./contracts.ts";
import type { parseTemplateUploadRequest } from "./requests.ts";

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
  const bytes = await readPdfFile(request.file);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const path = `templates/${request.family}/${crypto.randomUUID()}.pdf`;
  const metadata = {
    p_storage_path: path,
    p_pdf_sha256: Array.from(
      new Uint8Array(digest),
      (byte) => byte.toString(16).padStart(2, "0"),
    )
      .join(""),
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
    return await readSingleDocumentRpc(
      RPC.registerTemplate,
      client.rpc(RPC.registerTemplate, {
        ...metadata,
        p_family: request.family,
        p_expected_family_id: request.expectedFamilyId,
      }),
    );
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
      !isTemplateLocation(target, templateId) ||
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

export async function getTemplateDownload(
  client: ContractClient,
  storageClient: SupabaseClient,
  artifactType: ContractTemplateArtifact,
  templateId: string,
): Promise<{ url: string; filename: string }> {
  const file = await readSingleDocumentRpc(
    RPC.getFile,
    client.rpc(RPC.getFile, {
      p_artifact_type: artifactType,
      p_artifact_id: templateId,
    }),
  );
  if (!isTemplateLocation(file, templateId)) throw new DocumentContractError();
  return await createDocumentDownload(
    storageClient,
    file.storage_path,
    safePdfFilename(file.original_filename),
  );
}

function isTemplateLocation(
  file: ContractFileLocation,
  templateId: string,
): boolean {
  return file.template_id === templateId &&
    file.bucket_id === CLIENT_CONTRACTS_BUCKET &&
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
