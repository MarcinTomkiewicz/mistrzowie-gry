import type {
  CatalogPriceEntry,
  CatalogResolvedProduct,
} from '../../types/commercial-catalog';
import type { ContractCatalogContext } from '../../types/contract-catalog-context';
import { EdgeFunctionError } from '../../types/edge-function-error';
import { readCatalogContext } from '../commercial-catalog/commercial-catalog.contract';
import { contractCatalogContextReader } from './contract-catalog-context.contract';

describe('Contract catalog context', () => {
  const templateId = 'f7317788-a155-4bc8-a2b9-9b829a494e67';
  const familyId = 'bd2392b9-e9b0-4083-aeb6-5f51cf0f9fcd';
  const categoryId = '27c487d8-04cd-48c6-8932-1352a5322ec6';
  const productId = '07012e3d-c4a2-4533-9706-529d7ce17fc4';
  const partyId = 'c717b70a-d9f1-4273-8816-791b28cf9b99';
  const inactive = {
    mode: 'not_applicable',
    presetId: null,
    value: null,
  } as const;
  const price = {
    type: 'fixed',
    amount: 120,
    currency: 'PLN',
    unit: 'package',
    note: null,
  } as const;
  const base = {
    id: 'd062dbfe-2a56-43ec-afbd-a89bff4ca4aa',
    label: null,
    primary: true,
    quantityRange: null,
    billingPeriod: 'package',
    status: 'active',
    chargeMode: 'selected',
    price,
    parameters: { meetingCount: 3 },
  } satisfies CatalogPriceEntry;
  const reference = {
    id: '0c5d4700-23c4-4088-be41-0a481a4ffe86',
    label: 'Za sesję',
    primary: false,
    quantityRange: null,
    billingPeriod: 'session',
    status: 'active',
    chargeMode: 'reference',
    parameters: {},
  } as const;
  const raw = {
    ...reference,
    price: null,
    referenceCalculation: { sourceVariantId: base.id, method: 'per_meeting' },
  } satisfies CatalogPriceEntry;
  const resolved = {
    ...reference,
    price: { ...price, unit: 'session', amount: 40 },
  } as const;
  const description = {
    id: '160b8f16-98f2-4c94-852c-3e751476361a',
    name: 'Zajęcia',
    archived: false,
    definitionId: null,
    content: {
      sections: [
        {
          blocks: [
            {
              type: 'paragraph',
              content: [{ type: 'strong', text: 'Cykl spotkań' }],
            },
          ],
        },
      ],
    },
  } satisfies CatalogResolvedProduct['data']['descriptions'][number];
  const parameters = {
    duration: null,
    participants: null,
    meetings: null,
    facilitators: null,
  };
  const item = {
    name: 'Warsztat',
    position: 1,
    archived: false,
    descriptions: [],
    prices: [],
    duration: inactive,
    participants: inactive,
    meetings: inactive,
    facilitators: null,
    settlementPartyIds: [],
    variantParameterKeys: [],
  };
  const product = {
    id: productId,
    kind: 'product',
    categoryId,
    data: {
      ...item,
      classification: 'product',
      addonPolicy: null,
      descriptions: [description],
      settlementPartyIds: [partyId],
      prices: [base, raw],
      variantParameterKeys: ['meetingCount'],
      duration: { mode: 'custom', presetId: null, value: 90 },
    },
    quantityOptions: [
      { priceVariantId: base.id, quantitySource: 'one', integerOnly: true },
    ],
    resolvedPrices: [base, resolved],
    resolvedParameters: { ...parameters, duration: 90 },
    settlementParties: [{ id: partyId, name: 'Organizator' }],
  } satisfies CatalogResolvedProduct;
  const addon = {
    id: '032a0077-4055-42ec-aac1-b27cfa74ffef',
    kind: 'addon',
    categoryRuleId: categoryId,
    productRuleId: null,
    data: {
      ...item,
      name: 'Materiały',
      classification: 'standard',
      addonPolicy: {
        availability: 'included',
        defaultSelected: true,
        quantitySource: 'one',
        includedQuantity: {
          multiplier: 1,
          maxUnits: null,
          priceVariantId: null,
          billingPeriod: 'one_time',
        },
      },
    },
    resolvedPrices: [],
    resolvedParameters: parameters,
    settlementParties: [],
  } satisfies ContractCatalogContext['addons'][number];
  const meal = {
    ...base,
    id: '073e4817-0765-43bc-9dfe-cd7af876b05a',
    price: { ...price, unit: 'day' },
    billingPeriod: 'day',
    parameters: {},
  } satisfies CatalogPriceEntry;
  const tariff = {
    ...addon,
    id: '833da91c-320e-48f0-be20-577ed4005a15',
    categoryRuleId: null,
    logisticsPurpose: 'client_charge',
    data: {
      ...item,
      name: 'Posiłki',
      classification: 'logistics',
      prices: [meal],
      addonPolicy: {
        availability: 'paid',
        quantitySource: 'person_days',
        defaultSelected: false,
        includedQuantity: null,
      },
    },
    resolvedPrices: [meal],
  } satisfies ContractCatalogContext['logistics'][number];
  const policy = {
    id: '954d1cc0-9937-41a5-a070-a43be50d8035',
    data: {
      name: 'Wyżywienie',
      position: 0,
      archived: false,
      purpose: 'client_charge',
      mealBands: [
        {
          minMinutes: 1,
          maxMinutes: null,
          itemId: tariff.id,
          priceVariantId: meal.id,
        },
      ],
      mealDeductions: { breakfast: 25, lunch: 50, dinner: 25 },
    },
  } satisfies ContractCatalogContext['logisticsPolicies'][number];
  const linked = {
    templateId,
    templateStatus: 'active',
    templateRevision: 2,
    templateSha256: 'd'.repeat(64),
    configurationFingerprint: '0'.repeat(32),
    familyId,
    familyContext: {
      familyId,
      revision: 1,
      categoryId,
      allowCategoryOnly: false,
      categoryStatus: 'available',
      products: [{ productId, status: 'available' }],
      updatedAt: '2026-12-30T12:00:00Z',
    },
    productId,
    catalogRevision: 23,
    catalogFingerprint: '1'.repeat(32),
    constantsFingerprint: '2'.repeat(32),
    dependencyFingerprint: '3'.repeat(32),
    linked: true,
    ready: true,
    selectionRequired: false,
    category: {
      id: categoryId,
      data: {
        name: 'Szkoły',
        position: 0,
        archived: false,
        taxDisplayMode: 'gross',
      },
    },
    product,
    products: [product],
    addons: [addon],
    logistics: [tariff],
    logisticsPolicies: [policy],
    constants: [
      { token: 'czas', valueType: 'duration', value: 90 },
      { token: 'limit', valueType: 'integer', value: 0 },
      { token: 'opis', valueType: 'text', value: null },
    ],
  } satisfies ContractCatalogContext;
  const selected = contractCatalogContextReader({
    template_id: templateId,
    product_id: productId,
  });
  const unselected = contractCatalogContextReader({
    template_id: templateId,
    product_id: null,
  });
  const pending = {
    ...linked,
    ready: false,
    selectionRequired: true,
    productId: null,
    product: null,
    addons: [],
    logistics: [],
    logisticsPolicies: [],
  };

  it('keeps reference prices, RichContent and client tariffs without materializing the catalog', () => {
    expect(selected(linked, 'context')).toEqual(linked);
    const { category, product, addons, logistics, logisticsPolicies } = linked;
    const existing = {
      revision: 23,
      state: 'published',
      category,
      product,
      addons,
      logistics,
      logisticsPolicies,
    } as const;
    expect(readCatalogContext(existing, 'catalog')).toEqual(existing);
  });

  it('retains the available list before selection and handles unavailable categories without fallback', () => {
    expect(unselected(pending, 'context')).toEqual(pending);
    const archived = {
      ...pending,
      category: null,
      products: [],
      familyContext: {
        ...linked.familyContext,
        categoryStatus: 'archived',
        products: [{ productId, status: 'category_unavailable' }],
      },
    } satisfies ContractCatalogContext;
    expect(unselected(archived, 'context')).toEqual(archived);
    const unpublished = {
      ...archived,
      catalogRevision: null,
      familyContext: {
        ...archived.familyContext,
        categoryStatus: 'not_published',
        products: [{ productId, status: 'not_published' }],
      },
    } satisfies ContractCatalogContext;
    expect(unselected(unpublished, 'context')).toEqual(unpublished);
    for (const invalid of [
      { ...pending, catalogRevision: null },
      { ...pending, ready: true },
      { ...pending, addons: [addon] },
      { ...pending, selectionRequired: false },
      { ...pending, products: [] },
      { ...archived, category: linked.category },
    ]) {
      expect(() => unselected(invalid, 'context')).toThrowError(
        EdgeFunctionError,
      );
    }
  });

  it('keeps catalog order distinct from family status order and respects optional selection', () => {
    const first = {
      ...product,
      id: '39bc5506-1761-4285-b129-606475fa66dc',
      data: { ...product.data, position: 0, name: 'Kurs' },
    };
    const familyContext = {
      ...linked.familyContext,
      allowCategoryOnly: true,
      products: [
        ...linked.familyContext.products,
        { productId: first.id, status: 'available' },
        {
          productId: '44be5951-669c-48ef-9af0-401d8015ec75',
          status: 'archived',
        },
      ],
    } satisfies ContractCatalogContext['familyContext'];
    const data = { ...linked, familyContext, products: [first, product] };
    expect(selected(data, 'context')).toEqual(data);
    const optional = { ...data, productId: null, product: null };
    expect(unselected(optional, 'context')).toEqual(optional);
    for (const delta of [
      { product: first },
      { products: [product, first] },
      { products: [first] },
      {
        products: [
          first,
          { ...product, data: { ...product.data, name: 'Inny' } },
        ],
      },
    ]) {
      expect(() => selected({ ...data, ...delta }, 'context')).toThrowError(
        EdgeFunctionError,
      );
    }
  });

  it('accepts a single null quantity key for a tier, never one for a planned price', () => {
    const tier = {
      ...base,
      chargeMode: 'volume',
      quantityRange: { min: 1, max: null, source: 'participants' },
      parameters: {},
      price: { ...price, unit: 'participant' },
    } satisfies CatalogPriceEntry;
    const tiered = {
      ...product,
      data: { ...product.data, prices: [tier] },
      resolvedPrices: [tier],
      quantityOptions: [
        {
          priceVariantId: null,
          integerOnly: true,
          quantitySource: 'participants',
        },
      ],
    } satisfies CatalogResolvedProduct;
    const data = { ...linked, product: tiered, products: [tiered] };
    expect(selected(data, 'context')).toEqual(data);
    const planned = {
      ...base,
      id: reference.id,
      primary: false,
      status: 'planned',
    } satisfies CatalogPriceEntry;
    const mixed = {
      ...product,
      data: { ...product.data, prices: [base, planned] },
      resolvedPrices: [base, planned],
    };
    expect(
      selected({ ...linked, product: mixed, products: [mixed] }, 'context')
        .product,
    ).toEqual(mixed);
    const invalid = {
      ...mixed,
      quantityOptions: [
        ...mixed.quantityOptions,
        { ...product.quantityOptions[0], priceVariantId: planned.id },
      ],
    };
    expect(() =>
      selected({ ...linked, product: invalid, products: [invalid] }, 'context'),
    ).toThrowError(EdgeFunctionError);
  });

  it('rejects broken identities, keys, fingerprints, constants and client-only boundaries', () => {
    for (const delta of [
      { extra: true },
      { templateStatus: 'retired' },
      { familyId: categoryId },
      { templateRevision: -1 },
      { templateSha256: 'a'.repeat(63) },
      { configurationFingerprint: null },
      { catalogFingerprint: 'a'.repeat(31) },
      { dependencyFingerprint: 'A'.repeat(32) },
      { constantsFingerprint: 'g'.repeat(32) },
      { catalogRevision: null },
      { product: null },
      { products: null },
      { products: [product, product] },
      { linked: false },
      { constants: null },
      { constants: [...linked.constants].reverse() },
      { constants: [{ ...linked.constants[0], value: 0 }] },
      { constants: [{ token: 'a', valueType: 'text', value: '[czas]' }] },
      { constants: [{ token: 'a', valueType: 'integer', value: '4' }] },
      { addons: [{ ...addon, categoryId: null }] },
      { addons: [{ ...addon, quantityOptions: [] }] },
      {
        addons: [
          {
            ...addon,
            data: {
              ...addon.data,
              addonPolicy: {
                ...addon.data.addonPolicy,
                availability: 'unavailable',
                includedQuantity: null,
                defaultSelected: false,
              },
            },
          },
        ],
      },
      {
        logistics: [{ ...tariff, logisticsPurpose: 'personnel_reimbursement' }],
      },
      {
        logisticsPolicies: [
          {
            ...policy,
            data: { ...policy.data, purpose: 'personnel_reimbursement' },
          },
        ],
      },
      {
        logisticsPolicies: [
          {
            ...policy,
            data: {
              ...policy.data,
              mealDeductions: { breakfast: 26, lunch: 50, dinner: 25 },
            },
          },
        ],
      },
    ])
      expect(() => selected({ ...linked, ...delta }, 'context')).toThrowError(
        EdgeFunctionError,
      );
  });

  it('checks nested raw/resolved price parity, variant permissions, descriptions and quantities', () => {
    for (const delta of [
      { resolvedPrices: [base, raw] },
      {
        resolvedPrices: [
          base,
          { ...resolved, referenceCalculation: raw.referenceCalculation },
        ],
      },
      {
        resolvedPrices: [
          { ...base, price: { ...price, amount: 130 } },
          resolved,
        ],
      },
      { data: { ...product.data, prices: [base, resolved] } },
      { data: { ...product.data, variantParameterKeys: [] } },
      {
        data: {
          ...product.data,
          descriptions: [
            {
              ...description,
              content: { sections: [{ title: 'Other', blocks: [] }] },
            },
          ],
        },
      },
      {
        data: {
          ...product.data,
          duration: { mode: 'preset', presetId: null, value: null },
        },
      },
      {
        quantityOptions: [
          {
            ...product.quantityOptions[0],
            quantitySource: 'hours',
            integerOnly: false,
          },
        ],
      },
      { settlementParties: [] },
    ]) {
      const changed = { ...product, ...delta };
      expect(() =>
        selected(
          { ...linked, product: changed, products: [changed] },
          'context',
        ),
      ).toThrowError(EdgeFunctionError);
    }
  });
});
