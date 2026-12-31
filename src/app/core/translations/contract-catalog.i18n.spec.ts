import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTransloco } from '@jsverse/transloco';

import common from '../../../../public/assets/i18n/pl/common.json';
import contract from '../../../../public/assets/i18n/pl/contractCatalog.json';
import { TranslocoHttpLoader } from '../loaders/transloco.loader';
import { CONTRACT_CATALOG_BINDING_KINDS } from '../types/contract-template-configuration';
import { createContractCatalogI18n } from './contract-catalog.i18n';

describe('Contract catalog source availability', () => {
  const resources = { common, contractCatalog: contract };
  const base = '/assets/i18n/pl/';

  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTransloco({
          config: {
            defaultLang: 'pl',
            availableLangs: ['pl'],
            failedRetries: 0,
          },
          loader: TranslocoHttpLoader,
        }),
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const source = TestBed.runInInjectionContext(createContractCatalogI18n);
    TestBed.tick();
    return { http, source };
  }

  for (const failed of ['common', 'contractCatalog'] as const) {
    it(`waits for both scopes and retries a failed ${failed} without fetching other dictionaries`, () => {
      const { http, source } = setup();
      const other = failed === 'common' ? 'contractCatalog' : 'common';
      const url = base + failed + '.json';
      expect(source.state().status).toBe('loading');
      http.expectOne(base + other + '.json').flush(resources[other]);
      expect(source.state().status).toBe('loading');
      http.expectOne(url).flush(null, {
        status: 503,
        statusText: 'Service Unavailable',
      });
      expect(source.state().status).toBe('failed');

      source.retry();
      expect(source.state().status).toBe('loading');
      http.expectOne(url).flush(resources[failed]);
      http.verify();

      const result = source.state();
      if (result.status !== 'ready')
        return fail('Expected all catalog sources after retry');
      expect(result.binding).toEqual(contract.binding);
      expect(Object.keys(result.sourceLabels).sort()).toEqual(
        Object.keys(CONTRACT_CATALOG_BINDING_KINDS).sort(),
      );
      const { labels, commercial, price } = common;
      expect(result.sourceLabels).toEqual({
        ...contract.sources,
        billingPeriod: commercial.fields.billingPeriod,
        includedMaxUnits: commercial.fields.includedMaxUnits,
        includedMultiplier: commercial.fields.includedMultiplier,
        chargeMode: commercial.fields.chargeMode,
        quantitySource: commercial.fields.quantitySource,
        logisticsPolicyName: commercial.fields.logisticsPolicyName,
        cooperationCount: commercial.fields.cooperationCount,
        travelMinutes: commercial.fields.travelMinutes,
        descriptionText: labels.description,
        settlement: labels.settlement,
        participantsMin: labels.participantsMin,
        participantsMax: labels.participantsMax,
        priceType: price.editor.fields.type,
        priceUnit: price.editor.fields.unit,
        amountBasis: price.editor.fields.basis,
        availability: labels.availability,
        durationMinutes: labels.durationMinutes,
        meetingCount: labels.meetingCount,
        isIncluded: commercial.addonAvailability.included,
        isClientProvided: commercial.addonAvailability.client_provided,
      });
    });
  }

  it('keeps exactly 53 sources when common has another commercial field', () => {
    const { http, source } = setup();
    http.expectOne(base + 'contractCatalog.json').flush(contract);
    http.expectOne(base + 'common.json').flush({
      ...common,
      commercial: {
        ...common.commercial,
        fields: {
          ...common.commercial.fields,
          unrelatedField: common.labels.name,
        },
      },
    });
    http.verify();

    const result = source.state();
    if (result.status !== 'ready')
      return fail(
        'Unrelated commercial fields must not block source selection',
      );
    const keys = Object.keys(result.sourceLabels);
    expect(keys.length).toBe(53);
    expect(keys.sort()).toEqual(
      Object.keys(CONTRACT_CATALOG_BINDING_KINDS).sort(),
    );
  });

  it('rejects a missing binding message even with all source labels present', () => {
    const { http, source } = setup();
    http.expectOne(base + 'common.json').flush(common);
    http.expectOne(base + 'contractCatalog.json').flush({
      ...contract,
      binding: { ...contract.binding, unavailable: '  ' },
    });
    expect(source.state().status).toBe('failed');
    http.verify();
  });

  it('rejects an incomplete set of commercial fields', () => {
    const { http, source } = setup();
    http.expectOne(base + 'contractCatalog.json').flush(contract);
    http.expectOne(base + 'common.json').flush({
      ...common,
      commercial: { ...common.commercial, fields: {} },
    });
    expect(source.state().status).toBe('failed');
    http.verify();
  });
});
