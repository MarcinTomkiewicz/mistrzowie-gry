import type {
  CatalogPriceEntry,
  CatalogResolvedProduct,
} from '../../types/commercial-catalog';
import type { LinkedPreparation } from '../../types/contract-terms-form';
import {
  contractTermsDraft,
  contractTermsOptions,
  contractTermsRequest,
  emptyContractLine,
} from './contract-terms-form';

describe('Contract terms from configured catalog choices', () => {
  const id = (n: number) =>
    '50aa904c-a869-400d-bc62-' + String(n).padStart(12, '0');
  const inactive = {
    mode: 'not_applicable',
    presetId: null,
    value: null,
  } as const;
  const price = {
    type: 'fixed',
    amount: 120,
    unit: 'participant',
    currency: 'PLN',
    note: null,
  } as const;
  const variant = {
    id: id(3),
    status: 'active',
    chargeMode: 'selected',
    label: null,
    primary: true,
    quantityRange: null,
    parameters: {},
    price,
    billingPeriod: 'month',
  } satisfies CatalogPriceEntry;
  const tier = {
    ...variant,
    chargeMode: 'volume',
    quantityRange: { source: 'participants', min: 1, max: null },
  } satisfies CatalogPriceEntry;
  const product: CatalogResolvedProduct = {
    id: id(2),
    kind: 'product',
    categoryId: id(1),
    data: {
      name: 'Warsztat',
      archived: false,
      position: 0,
      addonPolicy: null,
      classification: 'product',
      duration: inactive,
      meetings: inactive,
      participants: inactive,
      facilitators: null,
      variantParameterKeys: [],
      descriptions: [],
      settlementPartyIds: [],
      prices: [tier],
    },
    resolvedPrices: [tier],
    settlementParties: [],
    resolvedParameters: {
      participants: null,
      facilitators: null,
      meetings: null,
      duration: null,
    },
    quantityOptions: [
      {
        priceVariantId: null,
        quantitySource: 'participants',
        integerOnly: true,
      },
    ],
  };
  const group = {
    id: 'extras',
    label: 'Pakiety',
    minRows: 1,
    maxRows: 1,
    required: false,
  };
  const nextRowId = () => id(11);
  const source: LinkedPreparation = {
    status: 'linked',
    groups: [group],
    context: {
      templateId: id(5),
      templateStatus: 'active',
      templateRevision: 1,
      templateSha256: 'a'.repeat(64),
      configurationFingerprint: '0'.repeat(32),
      familyId: id(6),
      familyContext: {
        familyId: id(6),
        revision: 1,
        updatedAt: '2026-12-31T10:00:00Z',
        categoryId: id(1),
        categoryStatus: 'available',
        allowCategoryOnly: true,
        products: [{ productId: id(2), status: 'available' }],
      },
      productId: product.id,
      catalogRevision: 3,
      catalogFingerprint: '1'.repeat(32),
      constantsFingerprint: '2'.repeat(32),
      dependencyFingerprint: '3'.repeat(32),
      linked: true,
      ready: true,
      selectionRequired: false,
      category: {
        id: id(1),
        data: {
          name: 'Klub',
          archived: false,
          position: 0,
          taxDisplayMode: 'gross',
        },
      },
      product,
      products: [product],
      addons: [],
      logistics: [],
      logisticsPolicies: [],
      constants: [],
    },
  };
  const quote = {
    ...variant,
    id: id(7),
    price: { type: 'custom_quote', note: 'Do ustalenia' },
  } satisfies CatalogPriceEntry;
  const actual = {
    ...variant,
    id: id(8),
    price: { type: 'actual_cost', basis: 'ticket', note: 'Bilet' },
  } satisfies CatalogPriceEntry;
  const percent = {
    ...variant,
    id: id(9),
    price: {
      type: 'percentage',
      basis: 'base_service',
      value: null,
      minValue: 5,
      maxValue: 10,
      note: null,
    },
  } satisfies CatalogPriceEntry;
  const prices = [
    quote,
    actual,
    percent,
    { ...variant, status: 'planned' as const, primary: false },
  ];
  const addon: LinkedPreparation['context']['addons'][number] = {
    id: id(10),
    kind: 'addon',
    categoryRuleId: null,
    productRuleId: null,
    data: {
      ...product.data,
      name: 'Pakiet',
      classification: 'addon',
      prices,
      addonPolicy: {
        availability: 'paid',
        quantitySource: 'manual',
        defaultSelected: true,
        includedQuantity: null,
      },
      descriptions: [false, true].map((archived, index) => ({
        id: id(20 + index),
        archived,
        name: 'Opis',
        definitionId: null,
        content: {
          sections: [{ blocks: [{ type: 'paragraph', text: 'Pakiet' }] }],
        },
      })),
    },
    resolvedPrices: prices,
    settlementParties: [],
    resolvedParameters: product.resolvedParameters,
  };
  const category: LinkedPreparation = {
    ...source,
    context: {
      ...source.context,
      product: null,
      productId: null,
      addons: [addon],
    },
  };

  it('uses the whole tier schedule only after a choice and never fabricates a split', () => {
    const draft = contractTermsDraft(source, nextRowId);
    const options = contractTermsOptions(source);
    const request = () => contractTermsRequest(source, options, draft);
    expect(request()).toBeNull();
    draft.lines[0].choice = options.base[0].key;
    draft.lines[0].quantity = 5.5;
    expect(request()).toBeNull();
    draft.lines[0].quantity = 5;
    expect(request()?.lines[0]).toEqual(
      jasmine.objectContaining({
        itemId: product.id,
        groupId: null,
        rowId: null,
        priceVariantId: null,
        quantitySource: 'participants',
        quantity: 5,
        billingPeriod: 'month',
      }),
    );
    expect(request()?.serviceFacts.groupSizes).toBeNull();
    draft.groupSizes = '1, 3';
    expect(request()).toBeNull();
    draft.groupSizes = '2, 3';
    expect(request()?.serviceFacts.groupSizes).toEqual([2, 3]);
    draft.facilitators = 1;
    expect(request()).toBeNull();
  });

  it('binds paid rows to configured groups and distinguishes a required quote, zero and unknown costs', () => {
    const options = contractTermsOptions(category);
    expect(options.addons.map((o) => o.priceVariantId)).toEqual([
      quote.id,
      actual.id,
      percent.id,
    ]);
    const draft = contractTermsDraft(category, nextRowId);
    const request = () => contractTermsRequest(category, options, draft);
    expect(request()?.lines).toEqual([]);
    const row = emptyContractLine({ groupId: group.id, rowId: id(11) });
    draft.lines.push(row);
    row.quantity = 2;
    row.choice = options.addons[0].key;
    expect(request()).toBeNull();
    row.agreedAmount = 0;
    expect(request()).toBeNull();
    row.reason = 'Uzgodniono';
    row.descriptionId = id(21);
    expect(request()).toBeNull();
    row.descriptionId = id(20);
    expect(request()?.lines[0]).toEqual(
      jasmine.objectContaining({
        itemId: addon.id,
        groupId: group.id,
        rowId: id(11),
        descriptionId: id(20),
        quantity: 2,
        agreedAmount: 0,
        reason: 'Uzgodniono',
        promotion: null,
      }),
    );
    row.choice = options.addons[1].key;
    row.agreedAmount = null;
    row.reason = '';
    expect(request()?.lines[0].agreedAmount).toBeNull();
    row.promotionKind = 'amount';
    row.promotionValue = 1;
    row.promotionScope = 'whole_term';
    expect(request()).toBeNull();
    row.reason = 'Cena biletu';
    row.agreedAmount = 12;
    expect(request()?.lines[0].promotion?.value).toBe(1);
    row.groupId = 'manual';
    expect(request()).toBeNull();
  });

  it('keeps the negotiated percentage separate from the periodic promotion', () => {
    const options = contractTermsOptions(category);
    const draft = contractTermsDraft(category, nextRowId);
    const row = emptyContractLine({ groupId: group.id, rowId: id(12) });
    row.choice = options.addons[2].key;
    row.quantity = 1;
    row.percentage = 11;
    row.basisAmount = 200;
    draft.lines.push(row);
    const request = () => contractTermsRequest(category, options, draft);
    expect(request()).toBeNull();
    row.percentage = 7.125;
    row.promotionKind = 'percent';
    row.promotionValue = 15;
    row.promotionScope = 'once';
    expect(request()).toBeNull();
    row.promotionScope = 'months';
    expect(request()).toBeNull();
    row.months = 3;
    row.startMonth = '2027-01';
    expect(request()?.lines[0]).toEqual(
      jasmine.objectContaining({
        percentage: 7.125,
        basisAmount: 200,
        agreedAmount: null,
        promotion: {
          kind: 'percent',
          value: 15,
          scope: 'months',
          months: 3,
          startMonth: '2027-01',
        },
      }),
    );
  });

  const included = structuredClone(addon);
  included.id = id(30);
  included.data.addonPolicy = {
    availability: 'included',
    defaultSelected: true,
    quantitySource: 'participants',
    includedQuantity: {
      priceVariantId: quote.id,
      billingPeriod: 'month',
      maxUnits: null,
      multiplier: 1,
    },
  };
  const linked: LinkedPreparation = {
    ...category,
    context: { ...category.context, addons: [included] },
  };

  it('places a selected default in the sole configured group without charging an explicit row', () => {
    const draft = contractTermsDraft(linked, nextRowId);
    draft.participants = 6;
    const options = contractTermsOptions(linked);
    expect(options.addons).toEqual([]);
    const request = contractTermsRequest(linked, options, draft);
    expect(request?.includedPlacements).toEqual([
      {
        itemId: included.id,
        groupId: group.id,
        rowId: id(11),
        descriptionId: null,
      },
    ]);
    expect(request?.lines).toEqual([]);
    expect(request?.logisticsLines).toEqual([]);
    expect(request?.serviceFacts.participants).toBe(6);
    draft.includedPlacements = [];
    expect(contractTermsRequest(linked, options, draft)).toBeNull();
  });

  it('requires an explicit choice for ambiguous defaults or an unselected included item even in a mixed group', () => {
    const other = { ...group, id: 'other' };
    const source = structuredClone(linked);
    source.groups.push(other);
    const draft = contractTermsDraft(source, nextRowId);
    draft.participants = 6;
    const request = () =>
      contractTermsRequest(source, contractTermsOptions(source), draft);
    const placement = draft.includedPlacements[0];
    expect(placement.groupId).toBeNull();
    expect(request()).toBeNull();
    placement.groupId = 'manual';
    expect(request()).toBeNull();
    placement.groupId = other.id;
    placement.descriptionId = id(21);
    expect(request()).toBeNull();
    placement.descriptionId = id(20);
    const resolved = request();
    expect(resolved?.includedPlacements).toEqual([
      {
        itemId: included.id,
        groupId: other.id,
        rowId: id(11),
        descriptionId: id(20),
      },
    ]);
    placement.groupId = group.id;
    placement.descriptionId = null;
    expect(request()?.includedPlacements[0].rowId).toBe(id(11));
    expect(resolved?.includedPlacements[0].groupId).toBe(other.id);
    source.groups = [group];
    source.context.addons[0].data.addonPolicy.defaultSelected = false;
    const unselected = contractTermsDraft(source, nextRowId);
    expect(unselected.includedPlacements[0].groupId).toBeNull();
    expect(
      contractTermsRequest(source, contractTermsOptions(source), unselected),
    ).toBeNull();
  });

  it('keeps an optional active description with null placement outside bound groups', () => {
    const source = { ...linked, groups: [] };
    const draft = contractTermsDraft(source, nextRowId);
    draft.participants = 6;
    const request = () =>
      contractTermsRequest(source, contractTermsOptions(source), draft);
    const placement = draft.includedPlacements[0];
    expect(request()?.includedPlacements).toEqual([
      { itemId: included.id, groupId: null, rowId: null, descriptionId: null },
    ]);
    placement.descriptionId = id(20);
    expect(request()?.includedPlacements[0].descriptionId).toBe(id(20));
    placement.rowId = id(11);
    expect(request()).toBeNull();
    placement.groupId = group.id;
    expect(request()).toBeNull();
  });

  it('shares row bounds and UUIDs with paid items and rejects duplicate or substituted entitlements', () => {
    const catalogOnly = { ...group, required: true, minRows: 2, maxRows: 2 };
    const source = {
      ...linked,
      groups: [catalogOnly],
      context: { ...linked.context, addons: [addon, included] },
    };
    const options = contractTermsOptions(source);
    const draft = contractTermsDraft(source, nextRowId);
    draft.participants = 6;
    const request = () => contractTermsRequest(source, options, draft);
    expect(request()).toBeNull();
    const row = emptyContractLine({ groupId: group.id, rowId: id(11) });
    row.choice = options.addons[1].key;
    row.quantity = 1;
    draft.lines.push(row);
    expect(request()).toBeNull();
    row.rowId = id(12);
    expect(request()?.lines.map((line) => line.itemId)).toEqual([addon.id]);
    draft.lines.push({ ...row, rowId: id(13) });
    expect(request()).toBeNull();
    draft.lines.pop();
    catalogOnly.required = false;
    catalogOnly.maxRows = 1;
    catalogOnly.minRows = 1;
    expect(request()).toBeNull();
    draft.lines = [];
    expect(request()?.lines).toEqual([]);
    draft.includedPlacements.push({
      ...draft.includedPlacements[0],
      rowId: id(14),
    });
    catalogOnly.maxRows = 2;
    expect(request()).toBeNull();
    draft.includedPlacements.pop();
    draft.includedPlacements[0].itemId = addon.id;
    expect(request()).toBeNull();
  });
});
