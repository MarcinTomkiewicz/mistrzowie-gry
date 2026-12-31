import type { pricing as pricingCopy } from '../../../../public/assets/i18n/pl/commercialPages.json';
import type {
  CommercialPageLabelsTranslations,
  CommercialProductFieldLabelsTranslations,
  CommercialProductValueTranslations,
} from '../types/i18n/commercial-pages';
import type { MaterializedFieldKey } from '../types/commercial-materialized';
import { createCommonLabelsI18n, createCommonValuesI18n } from './common.i18n';
import { createScopedSectionsI18n } from './scoped.i18n';

export function createCommercialPageI18n() {
  const { page, productFieldKey, productValues, pricing } =
    createScopedSectionsI18n<{
      page: CommercialPageLabelsTranslations;
      productFieldKey: CommercialProductFieldLabelsTranslations;
      productValues: CommercialProductValueTranslations;
      pricing: typeof pricingCopy;
    }>('commercialPages', {
      page: 'page',
      productFieldKey: 'productFieldKey',
      productValues: 'productValues',
      pricing: 'pricing',
    });
  const commonLabels = createCommonLabelsI18n();
  const commonValues = createCommonValuesI18n();

  return {
    page,
    productValues,
    commonLabels,
    commonValues,
    productFieldLabel: (key: MaterializedFieldKey): string => {
      const labels = commonLabels();

      switch (key) {
        case 'name':
        case 'description':
        case 'price':
        case 'settlement':
        case 'participantsMin':
        case 'participantsMax':
        case 'duration':
        case 'frequency':
        case 'cooperationLength':
        case 'meetingCount':
        case 'includedAddons':
          return labels[key];
        case 'facilitators':
          return labels.facilitatorCount;
        case 'participants':
          return pricing().participants;
        default:
          return productFieldKey()[key];
      }
    },
  };
}
