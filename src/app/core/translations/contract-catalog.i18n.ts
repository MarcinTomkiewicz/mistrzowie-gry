import { inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import {
  catchError,
  combineLatest,
  map,
  of,
  startWith,
  Subject,
  switchMap,
} from 'rxjs';

import type contractCopy from '../../../../public/assets/i18n/pl/contractCatalog.json';
import {
  CONTRACT_CATALOG_BINDING_KINDS,
  type ContractCatalogBinding,
} from '../types/contract-template-configuration';
import type {
  CommonCommercialTranslations,
  CommonLabelsTranslations,
} from '../types/i18n/common';
import type { PriceTranslations } from '../types/i18n/price';
import { exactKeys, isRecord } from '../utils/is-record';
import { normalizeText } from '../utils/normalize-text';

const bindingKeys = [
  'heading',
  'manual',
  'fromCatalog',
  'dynamic',
  'required',
  'mixed',
  'inUse',
  'defaults',
  'groupHint',
  'unavailable',
] satisfies (keyof typeof contractCopy.binding)[];

function hasCompleteLabels(labels: unknown, keys: readonly string[]): boolean {
  return (
    isRecord(labels) &&
    exactKeys(labels, keys) &&
    Object.values(labels).every((value) => normalizeText(value) !== null)
  );
}

export function createContractCatalogI18n() {
  const transloco = inject(TranslocoService);
  const reload = new Subject<void>();
  const failed = { status: 'failed' } as const;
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
    labels: transloco.selectTranslateObject<CommonLabelsTranslations>(
      'labels',
      {},
      'common',
    ),
    price: transloco.selectTranslateObject<
      PriceTranslations['editor']['fields']
    >('price.editor.fields', {}, 'common'),
    commercial: transloco.selectTranslateObject<CommonCommercialTranslations>(
      'commercial',
      {},
      'common',
    ),
  }).pipe(
    map(({ binding, sources, labels, price, commercial }) => {
      if (!hasCompleteLabels(binding, bindingKeys)) return failed;
      const { fields, addonAvailability } = commercial;
      const sourceLabels = {
        ...sources,
        billingPeriod: fields?.billingPeriod,
        includedMaxUnits: fields?.includedMaxUnits,
        includedMultiplier: fields?.includedMultiplier,
        chargeMode: fields?.chargeMode,
        quantitySource: fields?.quantitySource,
        logisticsPolicyName: fields?.logisticsPolicyName,
        cooperationCount: fields?.cooperationCount,
        travelMinutes: fields?.travelMinutes,
        descriptionText: labels.description,
        settlement: labels.settlement,
        participantsMin: labels.participantsMin,
        participantsMax: labels.participantsMax,
        priceType: price.type,
        priceUnit: price.unit,
        amountBasis: price.basis,
        availability: labels.availability,
        durationMinutes: labels.durationMinutes,
        meetingCount: labels.meetingCount,
        isIncluded: addonAvailability?.included,
        isClientProvided: addonAvailability?.client_provided,
      } satisfies Record<ContractCatalogBinding['source'], string>;
      if (
        !hasCompleteLabels(
          sourceLabels,
          Object.keys(CONTRACT_CATALOG_BINDING_KINDS),
        )
      )
        return failed;
      return { status: 'ready', binding, sourceLabels } as const;
    }),
    catchError(() => of(failed)),
    startWith({ status: 'loading' } as const),
  );
  const state = toSignal(
    reload.pipe(
      startWith(undefined),
      switchMap(() => texts),
    ),
    { requireSync: true },
  );
  return { state, retry: () => reload.next() };
}
