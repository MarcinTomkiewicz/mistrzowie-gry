import { withSupabase } from 'npm:@supabase/server@^1';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@^2';

import {
  DocumentConflictError,
  documentErrorResponse,
  DocumentNotFoundError,
  DocumentRequestError,
  normalizeDocumentResponse,
  readDocumentRpc,
  readSingleDocumentRpc,
  successResponse,
} from '../_shared/document-api.ts';
import { readFormData, readJson } from '../_shared/http.ts';
import { type ClientContractsDatabase, RPC } from './contracts.ts';
import {
  parseAgreementUploadRequest,
  parseJsonRequest,
  parseTemplateUploadRequest,
} from './requests.ts';
import {
  deleteContractTemplate,
  getContractDownload,
  registerAgreementPdf,
  storeTemplatePdf,
} from './storage.ts';

const authenticatedFetch = withSupabase(
  { auth: 'user' },
  async (request, context) => {
    const requestId = crypto.randomUUID();
    const client: SupabaseClient<ClientContractsDatabase> = context.supabase;
    try {
      if (request.method !== 'POST') throw new DocumentRequestError();

      const contentType = request.headers.get('content-type')?.toLowerCase();
      if (contentType?.startsWith('multipart/form-data')) {
        const form = await readFormData(request, DocumentRequestError);
        if (form.get('action') !== 'uploadTemplate') {
          return successResponse(
            await registerAgreementPdf(
              client,
              context.supabaseAdmin,
              parseAgreementUploadRequest(form),
              requestId,
            ),
          );
        }
        const upload = parseTemplateUploadRequest(form);
        const families = await readDocumentRpc(
          RPC.listFamilies,
          client.rpc(RPC.listFamilies),
        );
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
        case 'listFamilies':
        case 'listFamilyContexts':
        case 'listTemplates':
        case 'listAgreements':
        case 'listCounterparties':
          return successResponse(
            await readDocumentRpc(
              RPC[action.action],
              client.rpc(RPC[action.action]),
            ),
          );
        case 'getCatalogContext':
          return successResponse(
            await readDocumentRpc(
              RPC.getCatalogContext,
              client.rpc(RPC.getCatalogContext, action.args),
            ),
          );
        case 'saveFamilyContext':
          return successResponse(
            await readDocumentRpc(
              RPC.saveFamilyContext,
              client.rpc(RPC.saveFamilyContext, action.args),
            ),
          );
        case 'createFamily':
        case 'renameFamily':
        case 'deleteFamily':
        case 'getTemplateConfiguration':
        case 'saveTemplateConfiguration':
        case 'copyTemplateConfiguration':
        case 'reassignTemplate':
        case 'approveTemplate':
          return successResponse(
            await readSingleDocumentRpc<unknown>(
              RPC[action.action],
              client.rpc(RPC[action.action], action.args),
            ),
          );
        case 'deleteTemplate':
          return successResponse(
            await deleteContractTemplate(
              client,
              context.supabaseAdmin,
              action.templateId,
              action.confirmActive,
              requestId,
            ),
          );
        case 'getDownloadUrl':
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
