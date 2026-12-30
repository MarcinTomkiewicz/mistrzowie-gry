import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTransloco } from '@jsverse/transloco';

import catalog from '../../../../public/assets/i18n/pl/adminCommercialCatalog.json';
import pages from '../../../../public/assets/i18n/pl/commercialPages.json';
import common from '../../../../public/assets/i18n/pl/common.json';
import contract from '../../../../public/assets/i18n/pl/contractCatalog.json';
import { TranslocoHttpLoader } from '../loaders/transloco.loader';
import { CONTRACT_CATALOG_BINDING_KINDS } from '../types/contract-template-configuration';
import { createCommonLabelsI18n } from './common.i18n';
import { createContractCatalogI18n } from './contract-catalog.i18n';

describe('Contract catalog source availability', () => {
  it('recovers from a failed scope and waits for all labels before enabling selection', () => {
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
    const source = TestBed.runInInjectionContext(() =>
      createContractCatalogI18n(createCommonLabelsI18n()),
    );
    TestBed.tick();
    const base = '/assets/i18n/pl/';
    http.expectOne(base + 'contractCatalog.json').flush(contract);
    http.expectOne(base + 'commercialPages.json').flush(pages);
    expect(source.state().status).toBe('loading');
    http.expectOne(base + 'adminCommercialCatalog.json').flush(null, {
      status: 503,
      statusText: 'Service Unavailable',
    });
    expect(source.state().status).toBe('failed');

    source.retry();
    expect(source.state().status).toBe('loading');
    http.expectOne(base + 'adminCommercialCatalog.json').flush(catalog);
    expect(source.state().status).toBe('loading');
    http.expectOne(base + 'common.json').flush(common);
    const result = source.state();
    if (result.status !== 'ready')
      return fail('Expected all catalog sources after retry');
    expect(Object.keys(result.sourceLabels).sort()).toEqual(
      Object.keys(CONTRACT_CATALOG_BINDING_KINDS).sort(),
    );
    expect(result.sourceLabels.isClientProvided).toBe(
      common.commercial.addonAvailability.client_provided,
    );
    http.verify();
  });
});
