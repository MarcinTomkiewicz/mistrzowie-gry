import { deepStrictEqual, equal, throws } from 'node:assert/strict';

import {
  DocumentRequestError,
  DocumentRpcError,
  documentErrorResponse,
  readDocumentRpc,
} from '../_shared/document-api.ts';
import { type ClientContractsDatabase, RPC } from './contracts.ts';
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

const facts = { participants: null, facilitators: null, groupSizes: null };
const empty = {
  productId: null,
  dependencyFingerprint: 'f'.repeat(32),
  lines: [],
  serviceFacts: facts,
  includedPlacements: [],
  logisticsLines: [],
  logisticsPolicyId: null,
  mealDays: [],
};
const resolve = {
  action: 'resolveCatalogTerms',
  template_id: template,
  request: empty,
};
const placement = { groupId: null, rowId: null, descriptionId: null };
const variant = '792b72db-cd55-43d8-8896-b35e44b7a742';
const item = 'e75f83b1-e6d6-4dd9-9b71-714d32652ff3';
const row = 'fd4ad819-8b5e-4083-b662-23dbda2e69c0';
const promotion = {
  kind: 'percent',
  value: 10.25,
  scope: 'months',
  months: 2,
  startMonth: '2027-01',
};
const base = {
  ...placement,
  itemId: product,
  priceVariantId: variant,
  quantitySource: 'participants',
  quantity: 6,
  billingPeriod: 'month',
  agreedAmount: null,
  reason: null,
  percentage: null,
  basisAmount: null,
  promotion,
};
const selected = {
  ...empty,
  productId: product,
  lines: [base],
  serviceFacts: { participants: 6, facilitators: 2, groupSizes: [2, 4] },
};
const addon = {
  ...base,
  itemId: item,
  groupId: 'dodatki',
  rowId: row,
  quantitySource: 'manual',
  quantity: 0,
  promotion: null,
};
const logistics = {
  ...base,
  itemId: item,
  quantitySource: 'kilometers',
  quantity: 2.1234,
  promotion: null,
};
const included = { ...placement, itemId: variant };
const day = {
  ...placement,
  personKey: item,
  serviceDate: '2028-02-29',
  travelMinutes: 480,
  breakfastProvided: true,
  lunchProvided: false,
  dinnerProvided: false,
};
const meals = { ...empty, logisticsPolicyId: variant, mealDays: [day] };

Deno.test(
  'terms map only the template and validated request to the typed JSONB RPC',
  () => {
    for (const payload of [
      empty,
      selected,
      { ...selected, lines: [{ ...base, priceVariantId: null }] },
      { ...selected, lines: [base, addon] },
      {
        ...empty,
        lines: [
          { ...addon, quantity: 0.0001, percentage: 33.3333, basisAmount: 0 },
        ],
      },
      { ...meals, logisticsLines: [logistics], includedPlacements: [included] },
      {
        ...meals,
        mealDays: [{ ...day, groupId: 'posilki', rowId: row }],
        lines: [addon],
      },
      {
        ...selected,
        lines: [
          {
            ...base,
            reason: 'Zgoda',
            agreedAmount: 0,
            promotion: { ...promotion, value: 0, kind: 'amount' },
          },
        ],
      },
    ]) {
      const parsed = parseJsonRequest({
        ...resolve,
        template_id: template.toUpperCase(),
        request: payload,
      });
      equal(parsed.action, 'resolveCatalogTerms');
      const args: ClientContractsDatabase['public']['Functions'][typeof RPC.resolveCatalogTerms]['Args'] =
        parsed.args;
      deepStrictEqual(args, { p_template_id: template, p_request: payload });
      equal(RPC[parsed.action], 'resolve_admin_contract_catalog_terms');
    }
  },
);

Deno.test(
  'terms require the exact envelope, request keys, identities and positive consistent facts',
  () => {
    for (const invalid of [
      { ...resolve, role: 'admin' },
      { ...resolve, template_id: template + ' ' },
      { ...resolve, action: RPC.resolveCatalogTerms },
      { action: resolve.action, template_id: template },
      { ...resolve, request: null },
    ])
      throws(() => parseJsonRequest(invalid), DocumentRequestError);
    for (const invalid of [
      { ...empty, manualLines: [] },
      { ...empty, lines: null },
      { ...empty, dependencyFingerprint: 'A'.repeat(32) },
      { ...empty, productId: 'bad' },
      { ...empty, productId: product },
      { ...empty, lines: [base] },
      {
        ...selected,
        lines: [base, { ...base, itemId: product.toUpperCase() }],
      },
      { ...selected, lines: [{ ...base, groupId: 'dodatki', rowId: row }] },
      { ...selected, serviceFacts: { ...facts, groupSizes: [] } },
      { ...selected, serviceFacts: { ...facts, groupSizes: [6, 0] } },
      { ...selected, serviceFacts: { ...facts, groupSizes: [3, 2] } },
      {
        ...selected,
        serviceFacts: {
          ...facts,
          participants: 6,
          facilitators: 1,
          groupSizes: [3, 3],
        },
      },
      { ...selected, serviceFacts: { ...facts, participants: '6' } },
    ])
      throws(
        () => parseJsonRequest({ ...resolve, request: invalid }),
        DocumentRequestError,
      );
  },
);

Deno.test(
  'line input rejects invalid quantity, period, money, overrides and promotions',
  () => {
    for (const delta of [
      { kind: 'manual' },
      { descriptionId: '' },
      { priceVariantId: false },
      { quantity: '6' },
      { quantity: 0 },
      { quantity: 2_147_483_648 },
      { quantity: 1.5 },
      { quantitySource: 'one' },
      { quantitySource: 'other' },
      { quantitySource: 'hours', quantity: 1.00001 },
      { billingPeriod: 'monthly' },
      { agreedAmount: 0 },
      { agreedAmount: 1.001, reason: 'Uzgodniono' },
      { agreedAmount: 1, reason: ' ' },
      { reason: 'a\nb' },
      { reason: 'a'.repeat(2001) },
      { percentage: 1.00001 },
      { percentage: 101 },
      { basisAmount: -1 },
      { basisAmount: 1e12 + 1 },
      { billingPeriod: 'package' },
      { promotion: { ...promotion, startMonth: '0000-01' } },
      { promotion: { ...promotion, value: 101 } },
      { promotion: { ...promotion, value: 1.123 } },
      { promotion: { ...promotion, scope: 'whole_term' } },
      {
        promotion: {
          ...promotion,
          months: null,
          startMonth: null,
          scope: 'once',
        },
      },
      {
        agreedAmount: 10,
        reason: 'Uzgodniono',
        promotion: { ...promotion, kind: 'amount' },
      },
    ])
      throws(
        () =>
          parseJsonRequest({
            ...resolve,
            request: { ...selected, lines: [{ ...base, ...delta }] },
          }),
        DocumentRequestError,
      );
  },
);

Deno.test(
  'row UUIDs are unique within each group across lines, included placements, travel and meals',
  () => {
    const placed = {
      ...included,
      groupId: addon.groupId,
      rowId: row.toUpperCase(),
    };
    for (const invalid of [
      { ...empty, lines: [{ ...addon, groupId: null }] },
      { ...empty, lines: [{ ...addon, rowId: 'row1' }] },
      { ...empty, lines: [{ ...addon, groupId: ' ' }] },
      { ...empty, lines: [addon, addon] },
      { ...empty, lines: [addon], includedPlacements: [placed] },
      { ...empty, lines: [addon], includedPlacements: [included] },
      {
        ...empty,
        includedPlacements: [
          included,
          { ...included, itemId: variant.toUpperCase() },
        ],
      },
      { ...empty, includedPlacements: [{ ...included, quantity: 1 }] },
      {
        ...empty,
        includedPlacements: [placed],
        logisticsLines: [{ ...logistics, rowId: row, groupId: addon.groupId }],
      },
      {
        ...meals,
        lines: [addon],
        mealDays: [{ ...day, rowId: row, groupId: addon.groupId }],
      },
      { ...empty, logisticsLines: [{ ...logistics, quantity: 0 }] },
      {
        ...empty,
        logisticsLines: [
          { ...logistics, quantitySource: 'person_days', quantity: 1 },
        ],
      },
      { ...empty, logisticsLines: [{ ...logistics, quantitySource: 'hours' }] },
      { ...meals, logisticsPolicyId: null },
      { ...meals, mealDays: [] },
      { ...meals, mealDays: [day, { ...day, personKey: item.toUpperCase() }] },
      { ...meals, mealDays: [{ ...day, serviceDate: '2027-02-29' }] },
      { ...meals, mealDays: [{ ...day, travelMinutes: 0 }] },
      { ...meals, mealDays: [{ ...day, lunchProvided: 1 }] },
    ])
      throws(
        () => parseJsonRequest({ ...resolve, request: invalid }),
        DocumentRequestError,
      );
  },
);

Deno.test(
  'terms enforce the 1 MiB jsonb text boundary including separator spaces',
  () => {
    // With empty groupSizes the request is 264 bytes. Each 1 adds three bytes except the first.
    const groupSizes = Array<number>(349_438).fill(1);
    const input = {
      ...resolve,
      request: { ...empty, serviceFacts: { ...facts, groupSizes } },
    };
    equal(parseJsonRequest(input).action, resolve.action);
    groupSizes[0] = 10;
    throws(() => parseJsonRequest(input), DocumentRequestError);
  },
);

Deno.test(
  'document RPC rejects missing data and maps database errors to the HTTP boundary',
  async () => {
    for (const rpc of [RPC.getCatalogContext, RPC.resolveCatalogTerms]) {
      for (const [code, status] of [
        ['42501', 403],
        ['22023', 400],
        ['23514', 409],
        ['40001', 409],
        ['55000', 500],
        ['P0002', 404],
        [null, 500],
      ] as const) {
        const error = code ? { code } : null;
        const response = await readDocumentRpc(
          rpc,
          Promise.resolve({ data: null, error }),
        ).then(
          () => {
            throw new Error('Expected a rejected document read');
          },
          (failure: unknown) => {
            if (code) {
              equal(
                failure instanceof DocumentRpcError && failure.sqlState,
                code,
              );
            }
            return documentErrorResponse(failure, 'offline-test');
          },
        );
        equal(response.status, status);
      }
    }
  },
);
