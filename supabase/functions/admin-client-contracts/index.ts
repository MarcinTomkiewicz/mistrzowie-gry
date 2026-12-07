import { withSupabase } from "npm:@supabase/server@^1";
import type { SupabaseClient } from "npm:@supabase/supabase-js@^2";
import { supportsContractGeneration } from "../../../src/app/core/domain/client-contracts/contract-runtime-support.ts";
import { isContractConfiguration } from "../../../src/app/core/domain/client-contracts/contract-template-validation.ts";

import {
  DocumentConflictError,
  DocumentContractError,
  documentErrorResponse,
  DocumentNotFoundError,
  DocumentRequestError,
  normalizeDocumentResponse,
  readDocumentRpc,
  readSingleDocumentRpc,
  successResponse,
} from "../_shared/document-api.ts";
import { readFormData, readJson } from "../_shared/http.ts";
import { type ClientContractsDatabase, RPC } from "./contracts.ts";
import { parseAgreementUploadRequest, parseJsonRequest, parseTemplateUploadRequest } from "./requests.ts";
import {
  deleteContractTemplate,
  getContractDownload,
  storeAgreementPdf,
  storeTemplatePdf,
} from "./storage.ts";

const authenticatedFetch = withSupabase(
  { auth: "user" },
  async (request, context) => {
    const requestId = crypto.randomUUID();
    const client: SupabaseClient<ClientContractsDatabase> = context.supabase;
    try {
      if (request.method !== "POST") throw new DocumentRequestError();

      const contentType = request.headers.get("content-type")?.toLowerCase();
      if (contentType?.startsWith("multipart/form-data")) {
        const families = await readDocumentRpc(
          RPC.listFamilies,
          client.rpc(RPC.listFamilies),
        );
        const form = await readFormData(request, DocumentRequestError);
        if (form.get("action") === "saveAgreement") {
          const { file, metadata } = parseAgreementUploadRequest(form);
          return successResponse(await storeAgreementPdf(
            client,
            context.supabaseAdmin,
            file,
            metadata,
            requestId,
          ));
        }
        const upload = parseTemplateUploadRequest(form);
        const family = families.find(({ family }) => family === upload.family);
        if (!family) throw new DocumentNotFoundError();
        if (family.family_id !== upload.expectedFamilyId) {
          throw new DocumentConflictError();
        }
        return successResponse(
          await storeTemplatePdf(
            client,
            context.supabaseAdmin,
            upload,
            requestId,
          ),
        );
      }

      const action = parseJsonRequest(
        await readJson(request, DocumentRequestError),
      );
      switch (action.action) {
        case "listFamilies":
        case "listTemplates":
        case "listAgreements":
        case "listCounterparties":
          return successResponse(
            await readDocumentRpc(RPC[action.action], client.rpc(RPC[action.action])),
          );
        case "createFamily":
        case "renameFamily":
        case "deleteFamily":
        case "getTemplateConfiguration":
        case "saveTemplateConfiguration":
        case "copyTemplateConfiguration":
        case "reassignTemplate":
        case "getAgreementFilename":
          return successResponse(
            await readSingleDocumentRpc<unknown>(RPC[action.action], client.rpc(RPC[action.action], action.args)),
          );
        case "approveTemplate": {
          const { p_template_id, p_expected_revision, p_pdf_sha256 } = action.args;
          const current = await readSingleDocumentRpc(RPC.getTemplateConfiguration, client.rpc(
            RPC.getTemplateConfiguration, { p_template_id, p_mode: "catalog" },
          ));
          if (current.configuration_revision !== p_expected_revision || current.pdf_sha256 !== p_pdf_sha256) {
            throw new DocumentConflictError();
          }
          const config = current.configuration;
          if (config !== null && !isContractConfiguration(config)) throw new DocumentContractError();
          if (config !== null && !supportsContractGeneration(config)) throw new DocumentRequestError();
          return successResponse(await readSingleDocumentRpc(RPC.approveTemplate, client.rpc(RPC.approveTemplate, action.args)));
        }
        case "deleteTemplate":
          return successResponse(
            await deleteContractTemplate(
              client,
              context.supabaseAdmin,
              action.templateId,
              action.confirmActive,
              requestId,
            ),
          );
        case "getDownloadUrl":
          return successResponse(
            await getContractDownload(
              client,
              context.supabaseAdmin,
              action.artifactType,
              action.artifactId,
            ),
          );
      }
    } catch (error) {
      return documentErrorResponse(error, requestId);
    }
  },
);

export default {
  fetch: async (request: Request) =>
    await normalizeDocumentResponse(await authenticatedFetch(request)),
};
