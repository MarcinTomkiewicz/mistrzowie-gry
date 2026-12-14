import type {
  CommercialPageLabelsTranslations,
  CommercialProductFieldLabelsTranslations,
  CommercialProductValueTranslations,
} from '../types/i18n/commercial-pages';
import type { MaterializedFieldKey } from '../types/commercial-materialized';
import {
  createCommonLabelsI18n,
  createCommonValuesI18n,
} from './common.i18n';
import { createScopedSectionsI18n } from './scoped.i18n';

export function createCommercialPageI18n() {
  const sections = createScopedSectionsI18n<{
    page: CommercialPageLabelsTranslations;
    productFieldKey: CommercialProductFieldLabelsTranslations;
    productValues: CommercialProductValueTranslations;
  }>('commercialPages', {
    page: 'page',
    productFieldKey: 'productFieldKey',
    productValues: 'productValues',
  });
  const commonLabels = createCommonLabelsI18n();
  const commonValues = createCommonValuesI18n();

  return {
    ...sections,
    commonLabels,
    commonValues,
    productFieldLabel: (key: MaterializedFieldKey): string => {
      const labels = commonLabels();

      switch (key) {
        case 'name':
        case 'description':
        case 'price':
        case 'duration':
        case 'frequency':
        case 'cooperationLength':
        case 'meetingCount':
        case 'includedAddons':
          return labels[key];
        case 'facilitators':
          return labels.facilitatorCount;
        default:
          return sections.productFieldKey()[key];
      }
    },
  };
}
