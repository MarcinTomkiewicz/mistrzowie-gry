import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import commercialPages from '../../../../../public/assets/i18n/pl/commercialPages.json';
import common from '../../../../../public/assets/i18n/pl/common.json';
import { CommercialReferencePrices } from '../../../common/commercial-page/commercial-reference-prices';
import { createCommercialPageI18n } from '../../translations/commercial-pages.i18n';
import { createCommercialPricingI18n } from '../../translations/commercial-pricing.i18n';
import type {
  MaterializedFieldKey,
  MaterializedPrice,
  MaterializedReference,
} from '../../types/commercial-materialized';
import { commercialPricePresentation } from './commercial-price-presentation';
import { commercialPriceGroups } from './commercial-product-fields';

describe('Public commercial prices', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            pl: common,
            'common/pl': common,
            'commercialPages/pl': commercialPages,
          },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
    });
  });

  function product(prices: MaterializedPrice[]): MaterializedReference {
    return {
      id: 'row',
      position: 0,
      catalogId: 'item',
      categoryId: null,
      descriptionId: null,
      priceVariantId: null,
      contextProductId: null,
      categoryRuleId: null,
      productRuleId: null,
      kind: 'product',
      taxDisplayMode: 'net',
      presentationName: 'Oferta',
      includedAddons: [],
      settlementParties: [],
      data: {
        name: 'Oferta',
        position: 0,
        archived: false,
        classification: 'product',
        prices,
        addonPolicy: null,
        settlementPartyIds: [],
        settlement: null,
        descriptions: [],
        participants: null,
        facilitators: null,
        duration: null,
        meetings: null,
      },
    };
  }

  function fixed(
    amount: number,
    unit: 'participant' | 'facilitator' | 'event' | 'session',
  ) {
    return {
      type: 'fixed',
      amount,
      currency: 'PLN',
      unit,
      note: null,
    } as const;
  }

  function projectGroup(
    item: MaterializedReference,
    field: MaterializedFieldKey = 'price',
    nameVisible = true,
  ) {
    return TestBed.runInInjectionContext(() => {
      const pricing = createCommercialPricingI18n();
      const page = createCommercialPageI18n();
      return commercialPricePresentation(
        commercialPriceGroups(item, field)[0],
        item,
        true,
        pricing,
        page,
        'pl',
        nameVisible,
      );
    });
  }

  it('shows only the rate, billing period and tax when a selected tier names the row', () => {
    for (const [min, max, label, amount] of [
      [1, 1, '1. prowadzący', 450],
      [2, 5, '2-5 prowadzących', 430],
      [6, null, '6+ prowadzących', 400],
    ] as const) {
      const price = fixed(amount, 'facilitator');
      const item = product([
        {
          id: 'selected',
          label,
          primary: min === 1,
          price,
          status: 'active',
          chargeMode: 'graduated',
          billingPeriod: 'event',
          quantityRange: { min, max, source: 'facilitators' },
          parameters: {},
        },
      ]);
      item.priceVariantId = 'selected';
      item.presentationName = label;
      const rows = projectGroup(item).variants;
      expect(rows.length).toBe(1);
      expect(rows[0]).toEqual(
        jasmine.objectContaining({
          label: '',
          terms: '',
          price,
          incremental: false,
          tax: common.price.tax.net,
          conditions: '/ ' + common.price.presentation.units.event,
        }),
      );
      expect(projectGroup(item, 'price', false).variants[0].label).toBe(label);
    }
  });

  it('keeps a tier not stated in the visible name or label', () => {
    const item = product([
      {
        id: 'rate',
        primary: true,
        label: null,
        status: 'active',
        parameters: {},
        chargeMode: 'volume',
        billingPeriod: 'event',
        price: fixed(369, 'facilitator'),
        quantityRange: { min: 2, max: 5, source: 'facilitators' },
      },
    ]);
    item.priceVariantId = 'rate';
    expect(projectGroup(item).variants[0].terms).toBe(
      common.labels.facilitator + ' 2-5',
    );
    item.data.prices[0].label = 'Pakiet';
    const [row] = projectGroup(item).variants;
    expect(row.label).toBe('Pakiet');
    expect(row.terms).toBe(common.labels.facilitator + ' 2-5');
    expect(row.incremental).toBeFalse();
  });

  it('keeps the facilitator tier when the same numbers describe hours', () => {
    const label = 'Pakiet 2-5 godzin';
    const item = product([
      {
        id: 'tier',
        label,
        primary: false,
        price: fixed(430, 'facilitator'),
        status: 'active',
        chargeMode: 'graduated',
        billingPeriod: 'event',
        quantityRange: { min: 2, max: 5, source: 'facilitators' },
        parameters: {},
      },
    ]);
    item.priceVariantId = 'tier';
    item.presentationName = label;
    for (const nameVisible of [true, false]) {
      const [row] = projectGroup(item, 'price', nameVisible).variants;
      expect(row.label).toBe(nameVisible ? '' : label);
      expect(row.terms).toBe(common.labels.facilitator + ' 2-5');
      expect(row.incremental).toBeTrue();
    }
  });

  it('presents per-facilitator surcharges once with flat group fees and marginal rates', () => {
    const bands = [
      [1, 1, '1 osoba', 40],
      [2, 2, '2 osoby', 20],
      [3, 5, '3-5 osób', 0],
      [6, 7, '6. i 7. osoba', 40],
      [8, 9, '8. i 9. osoba', 80],
      [10, null, 'Każda osoba od 10.', 120],
    ] as const;
    const item = product(
      bands.map(([min, max, label, amount]) => ({
        id: String(min),
        label,
        primary: min === 1,
        status: 'active',
        parameters: {},
        chargeMode: min < 6 ? 'flat' : 'graduated',
        billingPeriod: 'event',
        price: fixed(amount, min < 6 ? 'event' : 'participant'),
        quantityRange: { source: 'participants_per_facilitator', min, max },
      })),
    );
    item.kind = 'addon';
    item.data.classification = 'addon';
    item.data.addonPolicy = {
      availability: 'paid',
      defaultSelected: false,
      quantitySource: 'participants_per_facilitator',
      includedQuantity: null,
    };
    const rows = projectGroup(item).variants;
    expect(rows.length).toBe(bands.length);
    bands.forEach(([min, max, label, amount], index) => {
      expect(rows[index]).toEqual(
        jasmine.objectContaining({
          label,
          terms: '',
          price: fixed(amount, min < 6 ? 'event' : 'participant'),
          conditions:
            min < 6 ? 'za grupę' : max === null ? '' : 'za każdą z tych osób',
          incremental: true,
          tax: common.price.tax.net,
        }),
      );
    });

    const fixture = TestBed.createComponent(CommercialReferencePrices);
    fixture.componentRef.setInput('product', item);
    fixture.componentRef.setInput(
      'groups',
      commercialPriceGroups(item, 'price'),
    );
    fixture.componentRef.setInput('mixedTax', false);
    fixture.componentRef.setInput('locale', 'pl');
    fixture.detectChanges();
    const card: HTMLElement = fixture.nativeElement;
    const amounts = [
      '+40 zł za grupę',
      '+20 zł za grupę',
      '+0 zł za grupę',
      '+40 zł za każdą z tych osób',
      '+80 zł za każdą z tych osób',
      '+120 zł',
    ];
    const expected = bands
      .map(([, , label], i) => label + amounts[i])
      .join('')
      .replace(/\s+/g, '');
    expect(card.textContent.replace(/\s+/g, '')).toBe(expected);

    item.data.prices[3].label = '6-7 osób';
    item.data.prices[5].label = '10+ osób';
    fixture.componentRef.setInput(
      'groups',
      commercialPriceGroups(item, 'price'),
    );
    fixture.detectChanges();
    expect(card.textContent.replace(/\s+/g, '')).toBe(expected);

    item.data.prices[3].label = 'Pakiet 6-7 godzin';
    const qualified = projectGroup(item).variants[3];
    expect(qualified.label).toBe('Pakiet 6-7 godzin');
    expect(qualified.terms).toBe('6. i 7. osoba');

    item.data.prices[0].price = fixed(40, 'session');
    const session = projectGroup(item).variants[0];
    expect(session.incremental).toBeTrue();
    expect(session.conditions).toBe('za grupę / sesję / wydarzenie');

    item.data.prices[0].billingPeriod = 'month';
    const mixed = projectGroup(item).variants;
    expect(mixed[0].conditions).toContain(common.values.monthly.toLowerCase());
    expect(mixed[3].conditions).toContain(
      common.price.presentation.units.event,
    );
    expect(mixed[0].incremental).toBeFalse();

    for (const entry of item.data.prices) entry.billingPeriod = 'month';
    const monthly = projectGroup(item).variants;
    expect(monthly[0].incremental).toBeTrue();
    expect(monthly[0].conditions).toBe('za grupę / sesję co miesiąc');
    expect(monthly[5].conditions).toBe('co miesiąc');

    item.data.prices[3].quantityRange = {
      source: 'participants_per_facilitator',
      min: 6,
      max: 8,
    };
    item.data.prices[3].label = '6-8 osób';
    item.data.prices[4].quantityRange = {
      source: 'participants_per_facilitator',
      min: 9,
      max: 9,
    };
    item.data.prices[4].label = null;
    const positions = projectGroup(item).variants;
    expect(positions[3].label).toBe('Od 6. do 8. uczestnika');
    expect(positions[4].label).toBe('9. uczestnik');
    expect(positions[4].conditions).toBe('co miesiąc');
  });

  it('separates the primary price and differentiates two equal amounts by their parameters', () => {
    const item = product(
      [260, 470, 470, 870].map((amount, index) => ({
        id: String(index),
        price: fixed(amount, 'session'),
        label: null,
        primary: index === 0,
        status: 'active',
        chargeMode: 'selected',
        billingPeriod: 'session',
        quantityRange: null,
        parameters: {
          durationMinutes: index % 2 ? 120 : 60,
          meetingCount: index < 2 ? 1 : 2,
        },
      })),
    );
    const main = projectGroup(item, 'primaryPrices').variants;
    expect(main.map((row) => row.price)).toEqual([fixed(260, 'session')]);
    const variants = projectGroup(item, 'variantPrices').variants;
    expect(variants.map((row) => row.price)).toEqual([
      fixed(470, 'session'),
      fixed(470, 'session'),
      fixed(870, 'session'),
    ]);
    expect(new Set(variants.map((row) => row.label)).size).toBe(3);
    expect(variants.every((row) => row.label && !row.conditions)).toBeTrue();
  });

  it('pairs each weekly schedule with its price and groups the monthly participant rate only when shared', () => {
    const item = product(
      [260, 470, 470, 870].map((amount, index) => ({
        id: String(index),
        price: fixed(amount, 'participant'),
        label: [
          null,
          '2 godziny, 2 razy w tygodniu',
          '4 godziny, 1 raz w tygodniu',
          '4 godziny, 2 razy w tygodniu',
        ][index],
        primary: index === 0,
        status: 'active',
        chargeMode: 'selected',
        billingPeriod: 'month',
        quantityRange: null,
        parameters:
          index === 0
            ? {}
            : {
                durationMinutes: index < 2 ? 120 : 240,
                frequency: {
                  count: (index % 2) + 1,
                  interval: 1,
                  unit: 'week',
                },
              },
      })),
    );
    item.data.duration = 120;
    item.data.meetings = {
      meetingCount: null,
      cooperationLength: null,
      frequency: { count: 1, interval: 1, unit: 'week' },
    };
    const main = projectGroup(item, 'primaryPrices');
    const variants = projectGroup(item, 'variantPrices');
    const rates = [...main.variants, ...variants.variants];
    expect(rates.map((row) => row.label)).toEqual([
      '1 × 2 godz. co tydzień',
      '2 × 2 godz. co tydzień',
      '1 × 4 godz. co tydzień',
      '2 × 4 godz. co tydzień',
    ]);
    expect(rates.map((row) => row.price)).toEqual(
      item.data.prices.map((entry) => entry.price),
    );
    expect(
      rates.every((row) => !row.conditions && row.tax === common.price.tax.net),
    ).toBeTrue();
    expect(main.billing).toBe('na uczestnika / miesiąc');
    expect(variants.billing).toBe(main.billing);
    const special = '2 godziny, 2 razy w tygodniu - zajęcia indywidualne';
    item.data.prices[1].label = special;
    expect(projectGroup(item, 'variantPrices').variants[0].label).toBe(special);
    item.data.prices[1].billingPeriod = 'session';
    item.data.prices[1].label = 'Pakiet specjalny';
    const mixed = projectGroup(item, 'variantPrices');
    expect(mixed.billing).toBeNull();
    expect(mixed.variants[0].label).toBe('Pakiet specjalny');
    expect(mixed.variants[1].conditions).toBe(
      common.values.monthly.toLowerCase(),
    );
  });

  it('shows the included allowance instead of a separate taxed charge', () => {
    const item = product([]);
    item.includedAddons.push({
      id: 'extra',
      name: 'Sesje',
      classification: 'standard',
      unitDurationMinutes: null,
      priceVariant: {
        id: 'inc',
        primary: true,
        label: null,
        price: fixed(35, 'session'),
        parameters: {},
        status: 'active',
        billingPeriod: null,
        chargeMode: 'selected',
        quantityRange: null,
      },
      policy: {
        availability: 'included',
        defaultSelected: true,
        quantitySource: 'facilitators',
        includedQuantity: {
          priceVariantId: 'inc',
          multiplier: 4,
          maxUnits: null,
          billingPeriod: 'one_time',
        },
      },
    });
    const [entry] = projectGroup(item, 'includedAddons').variants;
    const { allowance } = commercialPages.pricing;
    expect(entry.price).toBeNull();
    expect(entry.tax).toBeNull();
    expect(entry.scope).toContain(
      '4 ' + allowance.sessionForms.few + ' ' + allowance.facilitators,
    );
  });

  it('preserves planned availability, quote notes, percentage and informational rates', () => {
    const base = {
      label: null,
      status: 'active',
      primary: false,
      chargeMode: 'selected',
      parameters: {},
      billingPeriod: null,
      quantityRange: null,
    } as const;
    const item = product([
      { ...base, id: 'future', status: 'planned', price: null },
      {
        ...base,
        id: 'quote',
        price: { type: 'custom_quote', note: 'Według progów poniżej' },
      },
      {
        ...base,
        id: 'share',
        price: {
          type: 'percentage',
          basis: 'base_service',
          value: 12.5,
          minValue: null,
          maxValue: null,
          note: null,
        },
      },
      {
        ...base,
        id: 'reference',
        chargeMode: 'reference',
        billingPeriod: 'session',
        price: fixed(250, 'session'),
      },
      {
        ...base,
        id: 'travel',
        price: { type: 'actual_cost', basis: 'ticket', note: 'Bilet' },
      },
    ]);
    const rows = projectGroup(item).variants;
    expect(rows.map((row) => row.price)).toEqual(
      item.data.prices.map((entry) => entry.price),
    );
    expect(rows[0].terms).toBe(common.entityStatuses.planned.feminine);
    expect(rows[1].tax).toBeNull();
    expect(rows[2].tax).toBe(common.price.tax.net);
    expect(rows[3].terms).toBe(commercialPages.pricing.indicativeRate);
    expect(rows[4].tax).toBeNull();
  });
});
