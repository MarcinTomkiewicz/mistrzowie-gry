import { translateSignal } from '@jsverse/transloco';

import {
  createCommonActionsI18n,
  createCommonErrorsI18n,
  createCommonFormI18n,
  createCommonStatusI18n,
} from '../../../../core/translations/common.i18n';
import { createScopedSectionsI18n } from '../../../../core/translations/scoped.i18n';
import {
  createStaffingI18n,
  createStaffingTravelTermsI18n,
} from '../../../../core/translations/staffing.i18n';
import type { AdminStaffingTravelTermsEditorCopy } from '../../../../core/types/i18n/admin-staffing';

export function createStaffingRealizationTravelTermsEditorI18n() {
  return {
    ...createStaffingTravelTermsI18n(),
    ...createScopedSectionsI18n<
      Pick<AdminStaffingTravelTermsEditorCopy, 'page' | 'validation' | 'toast'>
    >('adminStaffing', {
      page: 'travelTerms.page',
      validation: 'travelTerms.validation',
      toast: 'travelTerms.toast',
    }),
    title: translateSignal(
      'shell.tabs.travelTerms',
      {},
      { scope: 'adminStaffing' },
    ),
    ...createStaffingI18n(),
    commonActions: createCommonActionsI18n(),
    commonErrors: createCommonErrorsI18n(),
    commonForm: createCommonFormI18n(),
    commonStatus: createCommonStatusI18n(),
  };
}
