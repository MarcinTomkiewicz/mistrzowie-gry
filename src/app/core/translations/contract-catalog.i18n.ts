import { computed, inject, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import {
  catchError,
  combineLatest,
  of,
  startWith,
  Subject,
  switchMap,
} from 'rxjs';

import type catalogCopy from '../../../../public/assets/i18n/pl/adminCommercialCatalog.json';
import type commercialCopy from '../../../../public/assets/i18n/pl/commercialPages.json';
import type contractCopy from '../../../../public/assets/i18n/pl/contractCatalog.json';
import {
  CONTRACT_CATALOG_BINDING_KINDS,
  type ContractCatalogBinding,
} from '../types/contract-template-configuration';
import type { CommonLabelsTranslations } from '../types/i18n/common';
import {
  createCommonCommercialI18n,
  createCommonPriceI18n,
} from './common.i18n';

export function createContractCatalogI18n(
  commonLabels: Signal<CommonLabelsTranslations>,
) {
  const transloco = inject(TranslocoService);
  const commonPrice = createCommonPriceI18n();
  const commercial = createCommonCommercialI18n();
  const reload = new Subject<void>();
  const texts = combineLatest({
    binding: transloco.selectTranslateObject<typeof contractCopy.binding>(
      'binding',
      {},
      'contractCatalog',
    ),
    sources: transloco.selectTranslateObject<typeof contractCopy.sources>(
      'sources',
      {},
      'contractCatalog',
    ),
    product: transloco.selectTranslateObject<
      typeof commercialCopy.productFieldKey
    >('productFieldKey', {}, 'commercialPages'),
    rates: transloco.selectTranslateObject<typeof commercialCopy.pricing>(
      'pricing',
      {},
      'commercialPages',
    ),
    catalog: transloco.selectTranslateObject<typeof catalogCopy.copy>(
      'copy',
      {},
      'adminCommercialCatalog',
    ),
  });
  const translations = toSignal(
    reload.pipe(
      startWith(undefined),
      switchMap(() =>
        texts.pipe(
          catchError(() => of(null)),
          startWith(undefined),
        ),
      ),
    ),
  );

  const state = computed(() => {
    const data = translations();
    if (data === null) return { status: 'failed' } as const;
    const labels = commonLabels();
    if (data === undefined || !Object.keys(labels).length) {
      return { status: 'loading' } as const;
    }
    const { binding, sources, product, rates, catalog } = data;
    const price = commonPrice().editor?.fields;
    const availability = commercial().addonAvailability;
    if (!binding.heading || !price || !availability) {
      return { status: 'failed' } as const;
    }
    const sourceLabels = {
      ...sources,
      descriptionText: labels.description,
      settlement: product.settlement,
      priceType: price.type,
      priceUnit: price.unit,
      billingPeriod: rates.period,
      chargeMode: catalog.chargeMode,
      amountBasis: price.basis,
      quantitySource: catalog.addonPolicy?.quantitySource,
      availability: labels.availability,
      logisticsPolicyName: catalog.mealAllowance?.policy,
      durationMinutes: labels.durationMinutes,
      meetingCount: labels.meetingCount,
      cooperationCount: catalog.serviceParameters?.cooperationCountLabel,
      participantsMin: product.participantsMin,
      participantsMax: product.participantsMax,
      travelMinutes: catalog.mealAllowance?.travelMinutes,
      includedMaxUnits: rates.maxUnits,
      includedMultiplier: rates.multiplier,
      isIncluded: availability.included,
      isClientProvided: availability.client_provided,
    } satisfies Record<ContractCatalogBinding['source'], string>;
    if (
      Object.keys(CONTRACT_CATALOG_BINDING_KINDS).some(
        (key) => !Object.hasOwn(sourceLabels, key),
      ) ||
      Object.values(sourceLabels).some(
        (label) => typeof label !== 'string' || !label.trim(),
      )
    ) {
      return { status: 'failed' } as const;
    }
    return { status: 'ready', binding, sourceLabels } as const;
  });
  return { state, retry: () => reload.next() };
}
