import type { CatalogImpactIssue, CatalogPublicationDiagnostic, CatalogPublicationError } from '../../types/catalog-publication';
import type { CommercialPagePublicationIssueCode } from '../../types/commercial-page-admin';
import { EdgeFunctionError } from '../../types/edge-function-error';
import { RpcError } from '../../types/rpc-error';
import {
  assertEdgeContract, createEdgeArrayReader, readEdgeLiteral, readEdgeObject, readEdgeString,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { catalogOptionalObject, catalogUniqueArray, readCatalogId } from './catalog-fields';

const issueCodes = [
  'required', 'invalid_slug', 'invalid_product_reference', 'duplicate_product_position', 'duplicate_section_position',
  'invalid_section_presentation', 'invalid_block_type', 'duplicate_block_position', 'invalid_rich_content', 'invalid_action',
  'duplicate_item_position', 'invalid_action_route', 'invalid_icon', 'invalid_product_collection', 'invalid_table',
  'invalid_price', 'unknown_token', 'constant_unpublished', 'placeholder_present',
] as const satisfies readonly CommercialPagePublicationIssueCode[];

const readDiagnostic = catalogOptionalObject({ reason: readEdgeString, token: readEdgeString });

function readIssue(value: unknown, path: string, page: boolean): CatalogImpactIssue {
  const { code, path: location, messageKey, ...extra } = readEdgeObject(value, path);
  const issue = page && code === 'preview_required' ? code : readEdgeLiteral(code, path + '.code', issueCodes);
  const suffix = issue.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
  assertEdgeContract(messageKey === 'commercial.validation.' + suffix, path + '.messageKey', 'the matching validation key');
  return { code: issue, path: readEdgeString(location, path + '.path'), messageKey, ...readDiagnostic(extra, path) };
}

export const readImpactIssues = createEdgeArrayReader((value, path) => readIssue(value, path, false));
export const readPageIssues = createEdgeArrayReader((value, path) => readIssue(value, path, true));

export const readDocumentIds = catalogUniqueArray(readCatalogId, (id) => id);

const readInvalidDocument = createStrictEdgeObjectReader({ documentId: readCatalogId, issues: readImpactIssues });

function readPublicationDetail(error: RpcError): CatalogPublicationDiagnostic | undefined {
  const parse = (): unknown => JSON.parse(error.details);
  if (error.code === '55000' && error.message === 'Existing published document is invalid.') {
    return readInvalidDocument(parse(), 'detail');
  }
  if (error.code === '23514') {
    if (error.message === 'Catalog publication is blocked.') return { blockedDocumentIds: readDocumentIds(parse(), 'detail') };
    if (error.message === 'Commercial page cannot be published.') return { issues: readImpactIssues(parse(), 'detail') };
  }
  return undefined;
}

const publicationErrors: ReadonlyMap<string, CatalogPublicationError['kind']> = new Map([
  ['40001', 'conflict'], ['42501', 'forbidden'], ['P0002', 'missing'], ['22023', 'invalid'],
  ['23514', 'incomplete'], ['55000', 'publishedInvalid'], ['23505', 'duplicate'],
]);

export function toCatalogPublicationError(error: unknown): CatalogPublicationError {
  if (error instanceof EdgeFunctionError) return { kind: 'contract' };
  if (!(error instanceof RpcError)) return { kind: 'failed' };
  const kind = publicationErrors.get(error.code);
  if (!kind) return { kind: 'failed' };

  try {
    const diagnostic = readPublicationDetail(error);
    return { kind, detail: error.message, diagnostic };
  } catch (failure) {
    if (failure instanceof SyntaxError || failure instanceof EdgeFunctionError) return { kind: 'contract', detail: error.message };
    throw failure;
  }
}

export function toPagePublicationError(error: unknown): CatalogPublicationError & { code?: string } {
  if (!(error instanceof RpcError)) return toCatalogPublicationError(error);
  const { code, message: detail, details } = error;
  if ((code === '22023' || code === '23514') && details?.trimStart().startsWith('[')) {
    try {
      const issues = readPageIssues(JSON.parse(details), 'detail');
      return { kind: code === '22023' ? 'invalid' : 'incomplete', code, detail, diagnostic: { issues } };
    } catch (failure) {
      if (failure instanceof SyntaxError || failure instanceof EdgeFunctionError) return { kind: 'contract', code, detail };
      throw failure;
    }
  }
  return { ...toCatalogPublicationError(error), code };
}
