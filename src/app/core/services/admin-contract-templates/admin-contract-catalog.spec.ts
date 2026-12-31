import { TestBed } from '@angular/core/testing';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { firstValueFrom } from 'rxjs';

import type { ContractCatalogContext } from '../../types/contract-catalog-context';
import type { ContractCatalogTermsRequest } from '../../types/contract-catalog-request';
import type { ContractCatalogTerms } from '../../types/contract-catalog-terms';
import { EdgeFunctionError } from '../../types/edge-function-error';
import { Supabase } from '../supabase/supabase';
import { AdminContractCatalog } from './admin-contract-catalog';

describe('Admin contract catalog transport', () => {
  const templateId = 'f7317788-a155-4bc8-a2b9-9b829a494e67';
  const familyId = 'bd2392b9-e9b0-4083-aeb6-5f51cf0f9fcd';
  const categoryId = '27c487d8-04cd-48c6-8932-1352a5322ec6';
  const unlinked = {
    templateId,
    templateStatus: 'staged',
    templateRevision: 0,
    templateSha256: 'a'.repeat(64),
    configurationFingerprint: '0'.repeat(32),
    familyId,
    familyContext: {
      familyId,
      revision: 0,
      categoryId: null,
      allowCategoryOnly: false,
      categoryStatus: 'unlinked',
      products: [],
      updatedAt: null,
    },
    productId: null,
    catalogRevision: null,
    catalogFingerprint: '1'.repeat(32),
    constantsFingerprint: '2'.repeat(32),
    dependencyFingerprint: '3'.repeat(32),
    linked: false,
    ready: true,
    selectionRequired: false,
    category: null,
    product: null,
    products: [],
    addons: [],
    logistics: [],
    logisticsPolicies: [],
    constants: [{ token: 'duration', valueType: 'duration', value: null }],
  } satisfies ContractCatalogContext;
  const invoke = jasmine.createSpy('invoke');
  let catalog: AdminContractCatalog;

  const request = {
    productId: null,
    dependencyFingerprint: unlinked.dependencyFingerprint,
    lines: [],
    serviceFacts: { participants: null, facilitators: null, groupSizes: null },
    includedPlacements: [],
    logisticsLines: [],
    logisticsPolicyId: null,
    mealDays: [],
  } satisfies ContractCatalogTermsRequest;
  const snapshot = {
    templateId,
    templateRevision: 7,
    templateSha256: unlinked.templateSha256,
    familyId,
    familyRevision: 2,
    categoryId,
    categoryName: 'Spotkania',
    taxDisplayMode: 'net',
    productId: null,
    catalogRevision: 23,
    catalogFingerprint: unlinked.catalogFingerprint,
    constantsFingerprint: unlinked.constantsFingerprint,
    dependencyFingerprint: request.dependencyFingerprint,
    constants: [],
    serviceFacts: request.serviceFacts,
    logisticsPolicyId: null,
    includedEntitlements: [],
    lines: [],
    prefill: {},
  } satisfies ContractCatalogTerms['snapshot'];
  const terms = { snapshot, fingerprint: 'b'.repeat(32) };

  beforeEach(() => {
    invoke.calls.reset();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Supabase,
          useValue: { client: () => ({ functions: { invoke } }) },
        },
      ],
    });
    catalog = TestBed.inject(AdminContractCatalog);
  });

  it('posts a category-only request unchanged and reads one canonical terms object', async () => {
    invoke.and.resolveTo({ error: null, data: { ok: true, data: terms } });
    expect(
      await firstValueFrom(
        catalog.resolveTerms(templateId.toUpperCase(), request),
      ),
    ).toEqual(terms);
    expect(invoke).toHaveBeenCalledOnceWith('admin-client-contracts', {
      method: 'POST',
      body: { action: 'resolveCatalogTerms', template_id: templateId, request },
    });
  });

  it('rejects invalid input before invoking Edge, including extra keys and inconsistent facts', async () => {
    await expectAsync(
      firstValueFrom(catalog.resolveTerms(templateId + ' ', request)),
    ).toBeRejectedWithError(EdgeFunctionError);
    for (const invalid of [
      { ...request, manualLines: [] },
      { ...request, dependencyFingerprint: 'A'.repeat(32) },
      { ...request, productId: categoryId },
      { ...request, logisticsPolicyId: familyId },
      {
        ...request,
        serviceFacts: { participants: 3, facilitators: 2, groupSizes: [2, 2] },
      },
    ]) {
      await expectAsync(
        firstValueFrom(catalog.resolveTerms(templateId, invalid)),
      ).toBeRejectedWithError(EdgeFunctionError);
    }
    expect(invoke).not.toHaveBeenCalled();
  });

  it('rejects malformed, stale and cross-template terms even with a success envelope', async () => {
    for (const data of [
      [terms],
      { ...terms, fingerprint: null },
      { ...terms, snapshot: { ...snapshot, manualLines: [] } },
      { ...terms, snapshot: { ...snapshot, templateId: familyId } },
      {
        ...terms,
        snapshot: { ...snapshot, dependencyFingerprint: 'e'.repeat(32) },
      },
    ]) {
      invoke.and.resolveTo({ error: null, data: { ok: true, data } });
      await expectAsync(
        firstValueFrom(catalog.resolveTerms(templateId, request)),
      ).toBeRejectedWithError(EdgeFunctionError);
    }
  });

  it('passes a zero override with a reason and propagates stale terms without retry', async () => {
    const selected: ContractCatalogTermsRequest = {
      ...request,
      productId: categoryId,
      lines: [
        {
          itemId: categoryId,
          groupId: null,
          rowId: null,
          priceVariantId: familyId,
          quantitySource: 'one',
          quantity: 1,
          billingPeriod: 'one_time',
          agreedAmount: 0,
          reason: 'Bez opłaty',
          percentage: null,
          basisAmount: null,
          promotion: null,
          descriptionId: null,
        },
      ],
    };
    const response = Response.json(
      { ok: false, code: 'CONFLICT', message: 'Conflict.' },
      { status: 409 },
    );
    invoke.and.resolveTo({
      data: null,
      error: new FunctionsHttpError(response),
    });
    await expectAsync(
      firstValueFrom(catalog.resolveTerms(templateId, selected)),
    ).toBeRejectedWith(
      jasmine.objectContaining({ status: 409, code: 'CONFLICT' }),
    );
    expect(invoke).toHaveBeenCalledOnceWith('admin-client-contracts', {
      method: 'POST',
      body: {
        action: 'resolveCatalogTerms',
        template_id: templateId,
        request: selected,
      },
    });
  });

  it('posts the explicit null selection and keeps constants even after unlink', async () => {
    for (const data of [
      unlinked,
      {
        ...unlinked,
        ready: false,
        catalogRevision: 23,
        familyContext: {
          ...unlinked.familyContext,
          revision: 3,
          updatedAt: '2026-12-30T10:00:00Z',
        },
      },
    ]) {
      invoke.and.resolveTo({ error: null, data: { ok: true, data } });
      expect(
        await firstValueFrom(catalog.getContext(templateId, null)),
      ).toEqual(data);
      expect(invoke).toHaveBeenCalledWith('admin-client-contracts', {
        method: 'POST',
        body: {
          action: 'getCatalogContext',
          template_id: templateId,
          product_id: null,
        },
      });
    }
  });

  it('accepts a published category with no product and rejects another target or invalid envelope', async () => {
    const data = {
      ...unlinked,
      linked: true,
      catalogRevision: 23,
      familyContext: {
        ...unlinked.familyContext,
        revision: 2,
        categoryId,
        categoryStatus: 'available',
        allowCategoryOnly: true,
        updatedAt: '2026-12-30T10:00:00Z',
      },
      category: {
        id: categoryId,
        data: {
          name: 'Spotkania',
          archived: false,
          position: 0,
          taxDisplayMode: 'net',
        },
      },
    } satisfies ContractCatalogContext;
    invoke.and.resolveTo({ error: null, data: { ok: true, data } });
    expect(await firstValueFrom(catalog.getContext(templateId, null))).toEqual(
      data,
    );
    await expectAsync(
      firstValueFrom(catalog.getContext(familyId, null)),
    ).toBeRejectedWithError(EdgeFunctionError);
    await expectAsync(
      firstValueFrom(catalog.getContext(templateId, categoryId)),
    ).toBeRejectedWithError(EdgeFunctionError);
    expect(invoke).toHaveBeenCalledWith('admin-client-contracts', {
      method: 'POST',
      body: {
        action: 'getCatalogContext',
        template_id: templateId,
        product_id: categoryId,
      },
    });
    for (const envelope of [
      { ok: true, data: [data] },
      { ok: true, data, extra: true },
      { ok: false, data },
    ]) {
      invoke.and.resolveTo({ error: null, data: envelope });
      await expectAsync(
        firstValueFrom(catalog.getContext(templateId, null)),
      ).toBeRejectedWithError(EdgeFunctionError);
    }
  });

  it('rejects malformed IDs before sending and preserves authenticated Edge errors', async () => {
    for (const id of ['', templateId + ' ', 'invalid']) {
      await expectAsync(
        firstValueFrom(catalog.getContext(id, null)),
      ).toBeRejectedWithError(EdgeFunctionError);
      await expectAsync(
        firstValueFrom(catalog.getContext(templateId, id)),
      ).toBeRejectedWithError(EdgeFunctionError);
    }
    expect(invoke).not.toHaveBeenCalled();
    const response = Response.json(
      { ok: false, code: 'ACCESS_DENIED', message: 'Access denied.' },
      { status: 403 },
    );
    invoke.and.resolveTo({
      data: null,
      error: new FunctionsHttpError(response),
    });
    await expectAsync(
      firstValueFrom(catalog.getContext(templateId, null)),
    ).toBeRejectedWith(
      jasmine.objectContaining({ status: 403, code: 'ACCESS_DENIED' }),
    );
  });
});
