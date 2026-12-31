import { deepStrictEqual, equal, throws } from 'node:assert/strict';

import {
  DocumentRequestError,
  documentErrorResponse,
  readDocumentRpc,
} from '../_shared/document-api.ts';
import { RPC } from './contracts.ts';
import { parseJsonRequest } from './requests.ts';

const template = 'd8c859eb-6dd7-4046-b79c-8a53d028b19f';
const product = '614a8e8d-4c09-40a3-a443-e12e41d689aa';
const request = {
  action: 'getCatalogContext',
  template_id: template,
  product_id: null,
};

Deno.test(
  'listFamilyContexts still routes without arguments to the family list RPC',
  () => {
    const list = { action: 'listFamilyContexts' } as const;
    const parsed = parseJsonRequest(list);
    deepStrictEqual(parsed, list);
    equal(RPC[parsed.action], 'list_admin_contract_family_contexts');
    throws(
      () => parseJsonRequest({ ...list, product_id: null }),
      DocumentRequestError,
    );
  },
);

Deno.test(
  'catalog requests require both exact fields, including explicit null',
  () => {
    for (const id of [null, product]) {
      const parsed = parseJsonRequest({
        ...request,
        template_id: template.toUpperCase(),
        product_id: id,
      });
      equal(parsed.action, 'getCatalogContext');
      deepStrictEqual(parsed, {
        action: request.action,
        args: { p_template_id: template, p_product_id: id },
      });
      equal(RPC[parsed.action], 'get_admin_contract_catalog_context');
    }
    for (const invalid of [
      { action: request.action, template_id: template },
      { action: request.action, product_id: null },
      { ...request, action: 'get_admin_contract_catalog_context' },
      { ...request, role: 'admin' },
      { ...request, template_id: null },
      { ...request, template_id: template + ' ' },
      { ...request, product_id: 'not-a-uuid' },
      { ...request, product_id: 0 },
      { ...request, product_id: [product] },
    ])
      throws(() => parseJsonRequest(invalid), DocumentRequestError);
  },
);

Deno.test(
  'document RPC rejects missing data and maps database errors to the HTTP boundary',
  async () => {
    for (const [code, status] of [
      ['42501', 403],
      ['22023', 400],
      ['23514', 409],
      ['P0002', 404],
      [null, 500],
    ] as const) {
      const error = code ? { code } : null;
      const response = await readDocumentRpc(
        RPC.getCatalogContext,
        Promise.resolve({ data: null, error }),
      ).then(
        () => {
          throw new Error('Expected a rejected document read');
        },
        (failure: unknown) => documentErrorResponse(failure, 'offline-test'),
      );
      equal(response.status, status);
    }
  },
);
