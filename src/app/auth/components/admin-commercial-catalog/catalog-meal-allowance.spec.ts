import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Select } from 'primeng/select';
import { of } from 'rxjs';

import catalog from '../../../../../public/assets/i18n/pl/adminCommercialCatalog.json';
import commercialPages from '../../../../../public/assets/i18n/pl/commercialPages.json';
import common from '../../../../../public/assets/i18n/pl/common.json';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import {
  CATALOG_LOGISTICS_PURPOSES,
  type CatalogMealCalculation,
  type CatalogState,
} from '../../../core/types/commercial-catalog';
import { CatalogMealAllowance } from './catalog-meal-allowance';

describe('Catalog meal calculator', () => {
  for (const purpose of CATALOG_LOGISTICS_PURPOSES) {
    it(`presents the shared meal facts and the ${purpose} result alongside local instructions`, async () => {
      const band = {
        minMinutes: 1,
        maxMinutes: null,
        itemId: 'tariff',
        priceVariantId: 'day',
      };
      const policy = {
        id: 'travel',
        data: {
          name: 'Wyjazd',
          archived: false,
          position: 0,
          purpose,
          mealBands: [band],
          mealDeductions: { breakfast: 25, lunch: 50, dinner: 25 },
        },
      };
      const calculation: CatalogMealCalculation = {
        policy,
        band,
        selectedVariant: {
          id: band.priceVariantId,
          primary: true,
          label: 'Doba',
          chargeMode: 'selected',
          status: 'active',
          billingPeriod: 'day',
          quantityRange: null,
          parameters: {},
          price: {
            type: 'fixed',
            amount: 120,
            unit: 'day',
            currency: 'PLN',
            note: null,
          },
        },
        facts: {
          travelMinutes: 480,
          breakfastProvided: false,
          lunchProvided: false,
          dinnerProvided: false,
        },
        rate: 120,
        deductionPercent: 0,
        deductionAmount: 0,
        payableAmount: 120,
      };
      const inactive = {
        mode: 'not_applicable',
        value: null,
        presetId: null,
      } as const;
      const snapshot: CatalogState = {
        draftRevision: 1,
        publishedRevision: null,
        publishedAt: null,
        published: null,
        previewedRevision: null,
        previewFingerprint: null,
        draft: {
          logisticsPolicies: [policy],
          categories: [],
          rules: [],
          settlementParties: [],
          servicePresets: [],
          descriptionDefinitions: [],
          items: [
            {
              id: band.itemId,
              kind: 'addon',
              categoryId: null,
              data: {
                name: 'Dieta',
                archived: false,
                position: 0,
                classification: 'logistics',
                prices: [calculation.selectedVariant],
                descriptions: [],
                variantParameterKeys: [],
                duration: inactive,
                participants: inactive,
                meetings: inactive,
                facilitators: null,
                settlementPartyIds: [],
                addonPolicy: {
                  availability: 'paid',
                  defaultSelected: false,
                  quantitySource: 'person_days',
                  includedQuantity: null,
                },
              },
            },
          ],
        },
      };
      const calculateMealAllowance = jasmine
        .createSpy<CommercialCatalogFacade['calculateMealAllowance']>(
          'calculateMealAllowance',
        )
        .and.returnValue(of({ status: 'ready', value: calculation }));
      TestBed.configureTestingModule({
        imports: [
          CatalogMealAllowance,
          TranslocoTestingModule.forRoot({
            langs: {
              pl: common,
              'common/pl': common,
              'commercialPages/pl': commercialPages,
              'adminCommercialCatalog/pl': catalog,
            },
            translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
          }),
        ],
        providers: [
          {
            provide: CommercialCatalogFacade,
            useValue: { saving: signal(false), calculateMealAllowance },
          },
          {
            provide: UiToast,
            useValue: { danger: jasmine.createSpy('danger') },
          },
        ],
      });
      const fixture = TestBed.createComponent(CatalogMealAllowance);
      fixture.componentRef.setInput('snapshot', snapshot);
      await fixture.whenStable();
      const root: HTMLElement = fixture.nativeElement;
      const labels = commercialPages.pricing.mealAllowance;
      expect(root.textContent).toContain(catalog.copy.mealAllowance.hint);
      for (const label of Object.values(labels.provided))
        expect(root.textContent).toContain(label);
      for (const [key, value] of Object.entries({
        state: 'draft',
        purpose,
        policy: policy.id,
      })) {
        const select = fixture.debugElement
          .queryAll(By.directive(Select))
          .map((node) => node.injector.get(Select))
          .find((control) => control.inputId() === 'meal-allowance-' + key);
        const option: unknown = select
          ?.options()
          ?.find((item) => select.getOptionValue(item) === value);
        if (!select || !option) throw new Error('Missing meal choice: ' + key);
        select.onOptionSelect(new Event('click'), option, false);
        await fixture.whenStable();
      }
      const form = root.querySelector('form');
      const minutes = root.querySelector<HTMLInputElement>('#meal-travel');
      if (!form || !minutes) throw new Error('Missing calculator');
      form.requestSubmit();
      await fixture.whenStable();
      expect(calculateMealAllowance).not.toHaveBeenCalled();
      expect(root.textContent).toContain(labels.invalidMinutes);
      minutes.value = '480';
      minutes.dispatchEvent(new Event('input'));
      form.requestSubmit();
      await fixture.whenStable();
      expect(calculateMealAllowance).toHaveBeenCalledOnceWith({
        state: 'draft',
        purpose,
        policyId: policy.id,
        facts: calculation.facts,
      });
      const summary = root.querySelector('section[role="status"]')?.textContent;
      for (const label of [
        labels.band,
        labels.rate,
        labels.deduction,
        labels.payable[purpose],
        '120',
      ]) {
        expect(summary).toContain(label);
      }
    });
  }
});
