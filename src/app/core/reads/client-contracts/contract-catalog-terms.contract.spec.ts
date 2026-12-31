import { EdgeFunctionError } from '../../types/edge-function-error';
import {
  readCatalogMealCalculation,
  readMealCalculation,
} from '../commercial-catalog/catalog-policies.contract';
import { readContractCatalogTerms } from './contract-catalog-terms.contract';

describe('Contract catalog terms', () => {
  const id = (n: number) =>
    'cdabfe00-d036-4a2d-b776-' + String(n).padStart(12, '0');
  const parameters = {
    duration: null,
    meetings: null,
    participants: null,
    facilitators: null,
  };
  const unused = { mode: 'not_applicable', presetId: null, value: null };
  const data = {
    name: 'Zajęcia',
    position: 1,
    archived: false,
    descriptions: [],
    duration: unused,
    meetings: unused,
    participants: unused,
    facilitators: null,
    variantParameterKeys: [],
    settlementPartyIds: [],
  };
  const price = {
    type: 'fixed',
    amount: 120,
    currency: 'PLN',
    unit: 'month',
    note: null,
  };
  const variant = {
    id: id(8),
    price,
    label: null,
    primary: true,
    billingPeriod: 'month',
    quantityRange: null,
    chargeMode: 'selected',
    status: 'active',
    parameters: {},
  };
  const description = {
    id: id(9),
    definitionId: id(10),
    name: 'Oferta',
    archived: false,
    content: {
      sections: [
        {
          blocks: [
            {
              type: 'paragraph',
              content: [{ type: 'strong', text: 'Czas [czas]' }],
            },
            { type: 'ordered-list', items: [{ text: 'Grupa' }] },
          ],
        },
      ],
    },
  };
  const selected = { ...variant, parameters: { durationMinutes: 60 } };
  const product = {
    id: id(4),
    kind: 'product',
    categoryId: id(3),
    data: {
      ...data,
      classification: 'product',
      prices: [selected],
      addonPolicy: null,
      descriptions: [description],
      settlementPartyIds: [id(6)],
      variantParameterKeys: ['durationMinutes'],
    },
    resolvedPrices: [selected],
    resolvedParameters: parameters,
    settlementParties: [{ id: id(6), name: 'Klub' }],
    quantityOptions: [
      { priceVariantId: variant.id, quantitySource: 'one', integerOnly: true },
    ],
  };
  const values = {
    itemName: data.name,
    descriptionText: null,
    settlement: null,
    priceVariantId: variant.id,
    priceType: 'fixed',
    priceUnit: 'month',
    billingPeriod: 'month',
    chargeMode: 'selected',
    amountBasis: 'unit',
    quantitySource: 'one',
    quantity: 1,
    availability: 'paid',
    isIncluded: false,
    isClientProvided: false,
    includedMaxUnits: null,
    includedMultiplier: null,
    includedWorkMinutes: null,
    includedDiscountPercent: 0,
    catalogAmount: 120,
    referenceAmount: 120,
    referenceTotal: 120,
    baseAmount: 120,
    amountAfterPromotion: 120,
    totalBeforePromotion: 120,
    totalAfterPromotion: 120,
    promotionKind: 'none',
    promotionScope: 'none',
    promotionValue: 0,
    promotionMonths: null,
    discountMode: 'none',
    discountPercent: null,
    discountAmount: null,
    durationMinutes: null,
    meetingCount: null,
    frequencyCount: null,
    frequencyInterval: null,
    frequencyUnit: null,
    cooperationCount: null,
    cooperationMode: null,
    cooperationUnit: null,
    participantsMin: null,
    participantsMax: null,
    facilitatorsMin: null,
    facilitatorsMax: null,
  };
  const line = {
    itemId: product.id,
    kind: 'product',
    groupId: null,
    rowId: null,
    sourceDefinition: product,
    descriptionId: null,
    selectedDescription: null,
    effectiveParameters: parameters,
    selectedVariant: variant,
    quantityTiers: [],
    agreedAmount: null,
    agreementReason: null,
    percentage: null,
    percentageBasisAmount: null,
    promotion: null,
    values,
  };
  const base = {
    ...line,
    descriptionId: description.id,
    selectedDescription: description,
    selectedVariant: selected,
    effectiveParameters: { ...parameters, duration: 60 },
    promotion: {
      kind: 'percent',
      value: 10,
      scope: 'months',
      months: 3,
      startMonth: '2027-01',
    },
    values: {
      ...values,
      settlement: 'Klub',
      descriptionText: 'Czas [czas]\nGrupa',
      durationMinutes: 60,
      promotionKind: 'percent',
      promotionScope: 'months',
      promotionMonths: 3,
      promotionValue: 10,
      discountMode: 'percent',
      discountPercent: 10,
      amountAfterPromotion: 108,
      totalAfterPromotion: 108,
    },
  };
  const snapshot = {
    templateId: id(1),
    templateRevision: 2,
    templateSha256: 'a'.repeat(64),
    familyId: id(2),
    familyRevision: 0,
    categoryId: id(3),
    categoryName: 'Szkoła',
    taxDisplayMode: 'gross',
    productId: null,
    catalogRevision: 7,
    catalogFingerprint: '1'.repeat(32),
    constantsFingerprint: '2'.repeat(32),
    dependencyFingerprint: '3'.repeat(32),
    constants: [],
    serviceFacts: { participants: null, facilitators: null, groupSizes: null },
    logisticsPolicyId: null,
    includedEntitlements: [],
    lines: [],
    prefill: {},
  };
  const byProduct = {
    ...snapshot,
    productId: product.id,
    lines: [base],
    constants: [{ token: 'czas', valueType: 'duration', value: null }],
    serviceFacts: { participants: 6, facilitators: 2, groupSizes: [4, 2] },
    prefill: {
      czasTrwania: 60,
      rodzaj: id(3),
      warunki: null,
      bezDoplat: false,
    },
  };
  const response = (snapshot: unknown) => ({
    snapshot,
    fingerprint: '0'.repeat(32),
  });
  function preserves(value: unknown) {
    const payload = response(value);
    expect<unknown>(
      readContractCatalogTerms(structuredClone(payload), 'terms'),
    ).toEqual(payload);
  }
  function rejects(value: unknown) {
    expect(() =>
      readContractCatalogTerms(response(value), 'terms'),
    ).toThrowError(EdgeFunctionError);
  }

  it('retains the raw definition, effective variant, selected RichContent, filtered constants and monthly promotion', () => {
    preserves(byProduct);
    preserves({ ...snapshot, prefill: { wybor: null, pozycje: [] } });
    for (const delta of [
      { fingerprint: null },
      { fingerprint: 'A'.repeat(32) },
      { canAccept: true },
    ])
      expect(() =>
        readContractCatalogTerms({ ...response(byProduct), ...delta }, 'terms'),
      ).toThrowError(EdgeFunctionError);
    for (const delta of [
      { productName: 'Other' },
      { templateRevision: -1 },
      { familyRevision: null },
      { templateSha256: 'short' },
      { dependencyFingerprint: 2 },
      { catalogRevision: null },
      { categoryId: id(15) },
      { productId: null },
      { lines: [] },
      { lines: [base, base] },
      { constants: [{ token: 'inne', valueType: 'text', value: 'tekst' }] },
      { serviceFacts: { ...byProduct.serviceFacts, participants: 7 } },
      { serviceFacts: { ...byProduct.serviceFacts, groupSizes: [] } },
    ])
      rejects({ ...byProduct, ...delta });
  });

  it('rejects altered source, missing fields, impossible variant projections and staffing-only values', () => {
    const missing: Partial<typeof base.values> = { ...base.values };
    delete missing.discountAmount;
    for (const delta of [
      { sourceDefinition: product.id },
      { sourceDefinition: { ...product, mealAllowance: null } },
      { sourceDefinition: { ...product, resolvedPrices: [variant] } },
      { selectedDescription: { ...description, definitionId: null } },
      { values: { ...base.values, descriptionText: 'Grupa' } },
      { descriptionId: null },
      { selectedVariant: variant },
      { quantityTiers: null },
      { kind: 'manual' },
      { mealAllowance: null },
      { effectiveParameters: parameters },
      { promotion: { ...base.promotion, startMonth: '0000-03' } },
      {
        promotion: {
          ...base.promotion,
          scope: 'once',
          months: null,
          startMonth: null,
        },
      },
      { values: missing },
      ...[
        { availability: 'unpriced' },
        { quantity: 0 },
        { priceUnit: 'table' },
        { promotionStartMonth: '2027-01' },
        { logisticsPolicyName: null },
        { promotionMonths: null },
        { durationMinutes: 30 },
        { referenceAmount: 0 },
        { totalAfterPromotion: '108' },
      ].map((change) => ({ values: { ...base.values, ...change } })),
    ])
      rejects({ ...byProduct, lines: [{ ...base, ...delta }] });
  });

  it('preserves ordered full tiers and server quantity totals without multiplying them by quantity', () => {
    const tier = {
      ...variant,
      price: { ...price, unit: 'participant' },
      quantityRange: { source: 'participants', min: 1, max: 4 },
      chargeMode: 'graduated',
    };
    const last = {
      ...tier,
      id: id(12),
      quantityRange: { ...tier.quantityRange, min: 5, max: null },
      price: { ...tier.price, amount: 60 },
    };
    const prices = [last, tier];
    const sourceDefinition = {
      ...product,
      data: { ...data, classification: 'product', addonPolicy: null, prices },
      resolvedPrices: prices,
      settlementParties: [],
      quantityOptions: [
        {
          quantitySource: 'participants',
          integerOnly: true,
          priceVariantId: null,
        },
      ],
    };
    const tiered = {
      ...line,
      sourceDefinition,
      selectedVariant: null,
      quantityTiers: [tier, last],
      values: {
        ...values,
        priceUnit: 'participant',
        quantitySource: 'participants',
        quantity: 6,
        amountBasis: 'quantity_total',
        priceVariantId: null,
        chargeMode: 'tiers',
        catalogAmount: 600,
        referenceAmount: 600,
        referenceTotal: 600,
        baseAmount: 600,
        amountAfterPromotion: 600,
        totalBeforePromotion: 600,
        totalAfterPromotion: 600,
      },
    };
    const payload = {
      ...byProduct,
      constants: [],
      prefill: { kwota: 600 },
      lines: [tiered],
    };
    preserves(payload);
    for (const delta of [
      { selectedVariant: tier },
      { quantityTiers: [tier] },
      { quantityTiers: prices },
      { quantityTiers: [tier.id, last.id] },
      { values: { ...tiered.values, amountBasis: 'unit' } },
      { values: { ...tiered.values, referenceTotal: 3600 } },
    ])
      rejects({ ...payload, lines: [{ ...tiered, ...delta }] });
  });

  const policy = {
    availability: 'paid',
    quantitySource: 'one',
    defaultSelected: false,
    includedQuantity: null,
  };
  const addon = {
    id: id(20),
    kind: 'addon',
    data: {
      ...data,
      classification: 'addon',
      addonPolicy: policy,
      prices: [variant],
    },
    categoryRuleId: null,
    productRuleId: null,
    resolvedPrices: [variant],
    resolvedParameters: parameters,
    settlementParties: [],
  };
  const placed = {
    ...line,
    itemId: addon.id,
    kind: 'addon',
    sourceDefinition: addon,
    groupId: 'dodatki',
    rowId: id(21),
  };
  const row = { id: placed.rowId, values: { wybor: addon.id, suma: 120 } };
  const grouped = { ...snapshot, lines: [placed], prefill: { dodatki: [row] } };

  it('requires the discounted unit amount as the total for a single product', () => {
    preserves(byProduct);
    rejects({
      ...byProduct,
      lines: [{ ...base, values: { ...base.values, totalAfterPromotion: 0 } }],
    });
  });

  it('requires zero totals for known unit prices at zero quantity', () => {
    const empty = {
      ...placed,
      sourceDefinition: {
        ...addon,
        data: {
          ...addon.data,
          addonPolicy: { ...policy, quantitySource: 'manual' },
        },
      },
      values: {
        ...values,
        quantitySource: 'manual',
        quantity: 0,
        referenceTotal: 0,
        totalBeforePromotion: 0,
        totalAfterPromotion: 0,
      },
    };
    const terms = {
      ...grouped,
      lines: [empty],
      prefill: { dodatki: [{ ...row, values: { wybor: addon.id, suma: 0 } }] },
    };
    preserves(terms);
    rejects({
      ...terms,
      lines: [
        {
          ...empty,
          values: {
            ...empty.values,
            referenceTotal: 120,
            totalBeforePromotion: 120,
            totalAfterPromotion: 120,
          },
        },
      ],
    });
  });

  it('distinguishes the whole-term discount amount from the canonical total on a unit price', () => {
    const promotion = {
      kind: 'amount',
      value: 15,
      scope: 'whole_term',
      months: null,
      startMonth: null,
    };
    const discounted = {
      ...placed,
      promotion,
      values: {
        ...values,
        promotionKind: 'amount',
        promotionScope: 'whole_term',
        promotionValue: 15,
        discountMode: 'amount',
        discountAmount: 15,
        totalAfterPromotion: 105,
        amountAfterPromotion: 105,
      },
    };
    preserves({ ...grouped, lines: [discounted] });
    rejects({
      ...grouped,
      lines: [
        { ...discounted, values: { ...discounted.values, discountAmount: 0 } },
      ],
    });
  });

  it('matches dynamic IDs, scalar types, row order and group ownership without requiring source-named keys', () => {
    const next = { ...placed, rowId: id(22) };
    const second = { ...row, id: next.rowId };
    const both = { ...grouped, lines: [placed, next] };
    preserves({ ...both, prefill: { dodatki: [row, second] } });
    for (const rows of [
      [second, row],
      [row, row],
      [row],
      [],
      [row, { ...second, values: { wybor: id(25), suma: 120 } }],
    ])
      rejects({ ...both, prefill: { dodatki: rows } });
    for (const prefill of [
      {},
      { dodatki: [{ ...row, manual: true }] },
      { dodatki: [{ ...row, values: { wybor: addon.id, suma: [1] } }] },
      { dodatki: [row], inne: { label: 'value' } },
      { dodatki: [row], pole: Infinity },
      { dodatki: [row], 'bad key': true },
    ])
      rejects({ ...grouped, prefill });
    rejects({
      ...snapshot,
      lines: [{ ...placed, rowId: null, groupId: null }],
    });
  });

  it('keeps unresolved actual cost nullable but requires a reason and agreed amount for a paid quote, including zero', () => {
    const open = {
      ...values,
      priceUnit: null,
      priceType: 'actual_cost',
      catalogAmount: null,
      referenceAmount: null,
      referenceTotal: null,
      baseAmount: null,
      amountAfterPromotion: null,
      totalBeforePromotion: null,
      totalAfterPromotion: null,
    };
    for (const priceType of ['actual_cost', 'custom_quote', 'from', 'range']) {
      const rawPrice =
        priceType === 'actual_cost'
          ? { type: priceType, basis: 'ticket', note: 'Bilet' }
          : priceType === 'custom_quote'
            ? { type: priceType, note: 'Wycena' }
            : priceType === 'from'
              ? { ...price, type: priceType }
              : {
                  type: priceType,
                  unit: 'month',
                  minAmount: 0,
                  maxAmount: 200,
                  note: null,
                  currency: 'PLN',
                };
      const selectedVariant = { ...variant, price: rawPrice };
      const sourceDefinition = {
        ...addon,
        data: { ...addon.data, prices: [selectedVariant] },
        resolvedPrices: [selectedVariant],
      };
      const unresolved = {
        ...placed,
        sourceDefinition,
        selectedVariant,
        values: {
          ...open,
          priceType,
          priceUnit: 'unit' in rawPrice ? rawPrice.unit : null,
        },
      };
      const terms = {
        ...grouped,
        prefill: { dodatki: [{ ...row, values: { wybor: addon.id } }] },
        lines: [unresolved],
      };
      if (priceType === 'actual_cost') {
        preserves(terms);
        const empty = {
          ...unresolved,
          sourceDefinition: {
            ...sourceDefinition,
            data: {
              ...sourceDefinition.data,
              addonPolicy: { ...policy, quantitySource: 'manual' },
            },
          },
          values: {
            ...unresolved.values,
            quantitySource: 'manual',
            quantity: 0,
          },
        };
        preserves({ ...terms, lines: [empty] });
        rejects({
          ...terms,
          lines: [{ ...empty, values: { ...empty.values, referenceTotal: 0 } }],
        });
      } else rejects(terms);
      rejects({
        ...terms,
        lines: [
          {
            ...unresolved,
            values: { ...unresolved.values, totalAfterPromotion: 0 },
          },
        ],
      });
      const agreed = {
        ...unresolved,
        agreedAmount: 0,
        agreementReason: 'Uzgodniono',
        values: {
          ...unresolved.values,
          referenceAmount: 0,
          referenceTotal: 0,
          baseAmount: 0,
          amountAfterPromotion: 0,
          totalBeforePromotion: 0,
          totalAfterPromotion: 0,
        },
      };
      preserves({ ...terms, lines: [agreed] });
      rejects({ ...terms, lines: [{ ...agreed, agreementReason: null }] });
    }
  });

  describe('Included entitlements', () => {
    const includedQuantity = {
      multiplier: 1,
      maxUnits: null,
      priceVariantId: null,
      billingPeriod: 'month',
    };
    const addonPolicy = {
      ...policy,
      availability: 'included',
      includedQuantity,
    };
    const sourceDefinition = {
      ...addon,
      data: {
        ...addon.data,
        classification: 'standard',
        prices: [],
        addonPolicy,
      },
      resolvedPrices: [],
    };
    const included = {
      ...placed,
      sourceDefinition,
      selectedVariant: null,
      values: {
        ...values,
        priceVariantId: null,
        priceType: null,
        priceUnit: null,
        chargeMode: 'unpriced',
        availability: 'included',
        isIncluded: true,
        includedMultiplier: 1,
        includedDiscountPercent: 100,
        discountMode: 'percent',
        discountPercent: 100,
        referenceAmount: null,
        referenceTotal: null,
        catalogAmount: null,
        baseAmount: 0,
        amountAfterPromotion: 0,
        totalBeforePromotion: 0,
        totalAfterPromotion: 0,
      },
    };
    const entry = {
      addonId: addon.id,
      name: data.name,
      policy: addonPolicy,
      categoryRuleId: null,
      productRuleId: null,
      quantity: 1,
      referenceTotal: null,
      payableTotal: 0,
      includedWorkMinutes: null,
      priceVariant: null,
      unitDurationMinutes: null,
    };
    const complete = {
      ...grouped,
      lines: [included],
      includedEntitlements: [entry],
      prefill: { dodatki: [{ ...row, values: { ...row.values, suma: 0 } }] },
    };
    it('requires matching included entitlements and retains an unknown reference separately from the zero payable', () => {
      preserves(complete);
      const pricedPolicy = {
        ...addonPolicy,
        includedQuantity: { ...includedQuantity, priceVariantId: variant.id },
      };
      const priced = {
        ...included,
        selectedVariant: variant,
        sourceDefinition: {
          ...addon,
          data: { ...addon.data, addonPolicy: pricedPolicy },
        },
        values: {
          ...included.values,
          priceType: 'fixed',
          chargeMode: 'selected',
          priceUnit: 'month',
          priceVariantId: variant.id,
          catalogAmount: 120,
          referenceAmount: 120,
          referenceTotal: 120,
        },
      };
      preserves({
        ...complete,
        lines: [priced],
        includedEntitlements: [
          {
            ...entry,
            policy: pricedPolicy,
            referenceTotal: 120,
            priceVariant: variant,
          },
        ],
      });
      for (const entries of [
        [],
        [entry, entry],
        [{ ...entry, referenceTotal: 0 }],
        [{ ...entry, quantity: 2 }],
        [{ ...entry, payableTotal: 1 }],
      ])
        rejects({ ...complete, includedEntitlements: entries });
      rejects({
        ...complete,
        lines: [{ ...included, promotion: base.promotion }],
      });
    });

    it('retains the uncapped six participants for both monthly frequencies and rejects inconsistent work minutes', () => {
      const participantPolicy = {
        ...addonPolicy,
        quantitySource: 'participants',
      };
      const effectiveParameters = { ...parameters, duration: 30 };
      const six = {
        ...included,
        sourceDefinition: {
          ...sourceDefinition,
          resolvedParameters: effectiveParameters,
          data: {
            ...sourceDefinition.data,
            addonPolicy: participantPolicy,
            duration: { mode: 'custom', presetId: null, value: 30 },
          },
        },
        effectiveParameters,
        values: {
          ...included.values,
          quantitySource: 'participants',
          quantity: 6,
          durationMinutes: 30,
          includedWorkMinutes: 180,
        },
      };
      const entitlement = {
        ...entry,
        policy: participantPolicy,
        quantity: 6,
        unitDurationMinutes: 30,
        includedWorkMinutes: 180,
      };
      const terms = {
        ...complete,
        serviceFacts: byProduct.serviceFacts,
        lines: [six],
        includedEntitlements: [entitlement],
      };
      preserves(terms);
      for (const count of [2, 4]) {
        const meetings = {
          frequency: { count, interval: 1, unit: 'month' },
          meetingCount: null,
          cooperationLength: null,
        };
        const subscription = {
          ...base,
          sourceDefinition: {
            ...product,
            data: {
              ...product.data,
              meetings: { mode: 'custom', presetId: null, value: meetings },
            },
            resolvedParameters: { ...parameters, meetings },
          },
          effectiveParameters: { ...base.effectiveParameters, meetings },
          values: {
            ...base.values,
            frequencyCount: count,
            frequencyInterval: 1,
            frequencyUnit: 'month',
          },
        };
        preserves({
          ...terms,
          productId: product.id,
          lines: [subscription, six],
          constants: byProduct.constants,
          prefill: { ...byProduct.prefill, ...terms.prefill },
        });
      }
      rejects({
        ...terms,
        lines: [{ ...six, values: { ...six.values, includedWorkMinutes: 1 } }],
        includedEntitlements: [{ ...entitlement, includedWorkMinutes: 1 }],
      });
      rejects({
        ...complete,
        lines: [
          {
            ...included,
            values: { ...included.values, includedWorkMinutes: 0 },
          },
        ],
        includedEntitlements: [{ ...entry, includedWorkMinutes: 0 }],
      });
    });

    it('preserves an effective event policy and its server totals for two tables independently of five participants', () => {
      const eventVariant = {
        ...variant,
        billingPeriod: null,
        price: { ...price, unit: 'session', amount: 30 },
        parameters: { durationMinutes: 30 },
      };
      const eventPolicy = {
        ...addonPolicy,
        quantitySource: 'facilitators',
        includedQuantity: {
          ...includedQuantity,
          multiplier: 4,
          billingPeriod: 'one_time',
          priceVariantId: variant.id,
        },
      };
      const eventAddon = {
        ...addon,
        categoryRuleId: id(44),
        data: {
          ...addon.data,
          variantParameterKeys: ['durationMinutes'],
          addonPolicy: eventPolicy,
          prices: [eventVariant],
        },
        resolvedPrices: [eventVariant],
      };
      preserves({
        ...complete,
        serviceFacts: { participants: 5, facilitators: 2, groupSizes: [3, 2] },
        lines: [
          {
            ...included,
            sourceDefinition: eventAddon,
            selectedVariant: eventVariant,
            effectiveParameters: { ...parameters, duration: 30 },
            values: {
              ...included.values,
              priceVariantId: variant.id,
              chargeMode: 'selected',
              priceType: 'fixed',
              priceUnit: 'session',
              billingPeriod: 'one_time',
              quantitySource: 'facilitators',
              includedMultiplier: 4,
              quantity: 8,
              durationMinutes: 30,
              includedWorkMinutes: 240,
              catalogAmount: 30,
              referenceAmount: 30,
              referenceTotal: 240,
            },
          },
        ],
        includedEntitlements: [
          {
            ...entry,
            categoryRuleId: eventAddon.categoryRuleId,
            policy: eventPolicy,
            priceVariant: eventVariant,
            quantity: 8,
            unitDurationMinutes: 30,
            includedWorkMinutes: 240,
            referenceTotal: 240,
          },
        ],
      });
    });
  });

  describe('Meal allowances', () => {
    const daily = {
      ...variant,
      billingPeriod: 'day',
      price: { ...price, unit: 'day' },
    };
    const band = {
      minMinutes: 1,
      maxMinutes: 300,
      itemId: id(45),
      priceVariantId: id(46),
    };
    const chosen = {
      minMinutes: 301,
      maxMinutes: null,
      itemId: addon.id,
      priceVariantId: variant.id,
    };
    const mealPolicy = {
      id: id(40),
      data: {
        name: 'Delegacja',
        position: 1,
        archived: false,
        purpose: 'client_charge',
        mealBands: [band, chosen],
        mealDeductions: { breakfast: 25, lunch: 50, dinner: 25 },
      },
    };
    const facts = {
      travelMinutes: 480,
      breakfastProvided: true,
      lunchProvided: false,
      dinnerProvided: false,
    };
    const calculation = {
      policy: mealPolicy,
      band: chosen,
      selectedVariant: daily,
      facts,
      rate: 120,
      deductionPercent: 25,
      deductionAmount: 30,
      payableAmount: 90,
    };
    const request = {
      state: 'published',
      purpose: 'client_charge',
      policyId: mealPolicy.id,
      facts,
    } as const;
    const mealAllowance = {
      ...calculation,
      personKey: id(41),
      serviceDate: '2028-02-29',
    };
    const sourceDefinition = {
      ...addon,
      logisticsPurpose: 'client_charge',
      resolvedPrices: [daily],
      data: {
        ...addon.data,
        classification: 'logistics',
        prices: [daily],
        addonPolicy: { ...policy, quantitySource: 'person_days' },
      },
    };
    const meal = {
      ...placed,
      sourceDefinition,
      selectedVariant: daily,
      groupId: null,
      rowId: null,
      mealAllowance,
      values: {
        ...values,
        priceUnit: 'day',
        billingPeriod: 'day',
        quantitySource: 'person_days',
        logisticsPolicyName: mealPolicy.data.name,
        travelMinutes: 480,
        mealDeductionPercent: 25,
        mealDeductionAmount: 30,
        baseAmount: 90,
        amountAfterPromotion: 90,
        totalBeforePromotion: 90,
        totalAfterPromotion: 90,
      },
    };
    const terms = {
      ...snapshot,
      logisticsPolicyId: mealPolicy.id,
      lines: [meal],
    };
    it('reads a full client meal with an unselected band, checks the day and excludes meal-only keys elsewhere', () => {
      expect<unknown>(
        readCatalogMealCalculation(calculation, 'meal', request),
      ).toEqual(calculation);
      expect(() =>
        readCatalogMealCalculation(calculation, 'meal', {
          ...request,
          policyId: id(99),
        }),
      ).toThrowError(EdgeFunctionError);
      preserves(terms);
      rejects({ ...terms, logisticsPolicyId: null });
      rejects({ ...terms, lines: [meal, meal] });
      for (const change of [
        { mealAllowance: null },
        { mealAllowance: { ...mealAllowance, serviceDate: '2027-02-29' } },
        { mealAllowance: { ...mealAllowance, band } },
        {
          sourceDefinition: {
            ...sourceDefinition,
            logisticsPurpose: 'personnel_reimbursement',
          },
        },
        { values: { ...meal.values, travelMinutes: 60 } },
        { values: { ...meal.values, mealDeductionAmount: null } },
      ])
        rejects({ ...terms, lines: [{ ...meal, ...change }] });
    });

    it('checks the meal reference and payable totals separately for one day', () => {
      for (const delta of [
        { referenceTotal: 0 },
        { totalBeforePromotion: 0, totalAfterPromotion: 0 },
      ]) {
        rejects({
          ...terms,
          lines: [{ ...meal, values: { ...meal.values, ...delta } }],
        });
      }
    });

    for (const { reason, change } of [
      { reason: 'an incorrect balance', change: { payableAmount: 0 } },
      {
        reason: 'a percentage inconsistent with the provided meals',
        change: { deductionPercent: 0 },
      },
      {
        reason: 'a balanced zero deduction for a 25% breakfast',
        change: { deductionAmount: 0, payableAmount: 120 },
      },
      {
        reason: 'a balanced deduction when no meals were provided (0%)',
        change: {
          facts: { ...facts, breakfastProvided: false },
          deductionPercent: 0,
        },
      },
      {
        reason:
          'a balanced nonzero payment when all meals were provided (100%)',
        change: {
          facts: { ...facts, lunchProvided: true, dinnerProvided: true },
          deductionPercent: 100,
        },
      },
      {
        reason: 'a balanced deduction one grosz above 25%',
        change: { deductionAmount: 30.01, payableAmount: 89.99 },
      },
    ]) {
      it('rejects ' + reason + ' in the reader and snapshot', () => {
        const invalid = { ...calculation, ...change };
        expect(() => readMealCalculation(invalid, 'meal')).toThrowError(
          EdgeFunctionError,
        );
        expect(() =>
          readCatalogMealCalculation(invalid, 'meal', {
            ...request,
            facts: invalid.facts,
          }),
        ).toThrowError(EdgeFunctionError);
        const amount = invalid.payableAmount;
        rejects({
          ...terms,
          lines: [
            {
              ...meal,
              mealAllowance: { ...mealAllowance, ...change },
              values: {
                ...meal.values,
                mealDeductionPercent: invalid.deductionPercent,
                mealDeductionAmount: invalid.deductionAmount,
                baseAmount: amount,
                amountAfterPromotion: amount,
                totalBeforePromotion: amount,
                totalAfterPromotion: amount,
              },
            },
          ],
        });
      });
    }

    it('preserves deductions rounded to the nearest grosz, including half-grosz ties and zero balances', () => {
      const fractional = {
        ...calculation,
        rate: 0.3,
        policy: {
          ...mealPolicy,
          data: {
            ...mealPolicy.data,
            mealDeductions: {
              breakfast: 12.3456,
              lunch: 66.6667,
              dinner: 20.9877,
            },
          },
        },
        facts: { ...facts, dinnerProvided: true },
        deductionPercent: 33.3333,
        deductionAmount: 0.1,
        payableAmount: 0.2,
      };
      for (const entry of [
        fractional,
        {
          ...calculation,
          rate: 4.02,
          deductionAmount: 1.01,
          payableAmount: 3.01,
        },
        {
          ...fractional,
          // The exact deduction ends in 0.499999 grosz, just below the tie.
          rate: 999_999_995_000.03,
          deductionAmount: 333_332_998_333.34,
          payableAmount: 666_666_996_666.69,
        },
        {
          ...fractional,
          facts: { ...fractional.facts, lunchProvided: true },
          deductionPercent: 100,
          deductionAmount: 0.3,
          payableAmount: 0,
        },
        {
          ...fractional,
          facts: { ...facts, breakfastProvided: false },
          deductionPercent: 0,
          deductionAmount: 0,
          payableAmount: 0.3,
        },
      ]) {
        const selectedVariant = {
          ...daily,
          price: { ...daily.price, amount: entry.rate },
        };
        const result = { ...entry, selectedVariant };
        expect<unknown>(readMealCalculation(result, 'meal')).toEqual(result);
        const personnel = {
          ...result,
          policy: {
            ...result.policy,
            data: { ...result.policy.data, purpose: 'personnel_reimbursement' },
          },
        };
        expect<unknown>(
          readCatalogMealCalculation(personnel, 'meal', {
            ...request,
            purpose: 'personnel_reimbursement',
            facts: result.facts,
          }),
        ).toEqual(personnel);
        preserves({
          ...terms,
          lines: [
            {
              ...meal,
              selectedVariant,
              sourceDefinition: {
                ...sourceDefinition,
                resolvedPrices: [selectedVariant],
                data: { ...sourceDefinition.data, prices: [selectedVariant] },
              },
              mealAllowance: { ...mealAllowance, ...result },
              values: {
                ...meal.values,
                catalogAmount: result.rate,
                referenceAmount: result.rate,
                referenceTotal: result.rate,
                mealDeductionPercent: result.deductionPercent,
                mealDeductionAmount: result.deductionAmount,
                baseAmount: result.payableAmount,
                amountAfterPromotion: result.payableAmount,
                totalBeforePromotion: result.payableAmount,
                totalAfterPromotion: result.payableAmount,
              },
            },
          ],
        });
      }
      for (const delta of [
        { payableAmount: 0.19 },
        { deductionPercent: 33.3334 },
      ]) {
        expect(() =>
          readCatalogMealCalculation(
            {
              ...fractional,
              selectedVariant: {
                ...daily,
                price: { ...daily.price, amount: fractional.rate },
              },
              ...delta,
            },
            'meal',
            {
              ...request,
              facts: fractional.facts,
            },
          ),
        ).toThrowError(EdgeFunctionError);
      }
    });
  });
});
