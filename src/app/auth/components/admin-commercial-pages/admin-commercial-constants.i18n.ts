import {
  createCommonActionsI18n,
  createCommonDurationUnitI18n,
  createCommonEntityStatusesI18n,
  createCommonErrorsI18n,
  createCommonFormI18n,
  createCommonLabelsI18n,
  createCommonStatusI18n,
  createCommonTableI18n,
  createCommonValuesI18n,
} from '../../../core/translations/common.i18n';
import { createScopedSectionsI18n } from '../../../core/translations/scoped.i18n';
import type {
  AdminCommercialConstantsActionTranslations,
  AdminCommercialConstantsConfirmationTranslations,
  AdminCommercialConstantsEditorTranslations,
  AdminCommercialConstantsPageTranslations,
  AdminCommercialConstantsStatusTranslations,
  AdminCommercialConstantsTableTranslations,
  AdminCommercialConstantsToastTranslations,
  AdminCommercialConstantsValidationTranslations,
  AdminCommercialConstantsValueTypeTranslations,
} from '../../../core/types/i18n/admin-commercial-constants';
import { EdgeFunctionError } from '../../../core/types/edge-function-error';
import { RpcError } from '../../../core/types/rpc-error';
import { createAdminCommercialPagesNavigationI18n } from './admin-commercial-pages.i18n';

export function createAdminCommercialConstantsI18n() {
  const translations = createScopedSectionsI18n<{
    page: AdminCommercialConstantsPageTranslations;
    table: AdminCommercialConstantsTableTranslations;
    editor: AdminCommercialConstantsEditorTranslations;
    actions: AdminCommercialConstantsActionTranslations;
    status: AdminCommercialConstantsStatusTranslations;
    toast: AdminCommercialConstantsToastTranslations;
    confirmation: AdminCommercialConstantsConfirmationTranslations;
    validation: AdminCommercialConstantsValidationTranslations;
    valueType: AdminCommercialConstantsValueTypeTranslations;
  }>('adminCommercialPages', {
    page: 'constants.page',
    table: 'constants.table',
    editor: 'constants.editor',
    actions: 'constants.actions',
    status: 'constants.status',
    toast: 'constants.toast',
    confirmation: 'constants.confirmation',
    validation: 'constants.validation',
    valueType: 'constants.valueType',
  });

  const errors = createCommonErrorsI18n();
  const commonLabels = createCommonLabelsI18n();
  const entityStatuses = createCommonEntityStatusesI18n();

  return {
    ...translations,
    failureDetail(action: 'load' | 'save' | 'delete' | 'publish', error: unknown): string {
      const toast = translations.toast();
      if (error instanceof EdgeFunctionError) return toast.invalidResponse;
      if (error instanceof RpcError) {
        switch (error.code) {
          case '42501': return errors().accessDenied;
          case '22023': return action === 'publish' ? toast.invalidSelection : toast.invalidInput;
          case '23505': return toast.duplicateToken;
          case 'P0002': return errors().notFound;
          case '55000': return action === 'delete' ? translations.actions().deleteUnavailable : toast.invalidPublication;
          case '23514': return toast.invalidCandidate;
          case '40001': return errors().concurrentModification;
        }
      }
      return toast[`${action}FailedDetail`];
    },
    navigation: createAdminCommercialPagesNavigationI18n(),
    commonActions: createCommonActionsI18n(),
    publicationLabel: (isPublished: boolean) =>
      isPublished ? entityStatuses().published?.feminine : commonLabels().unpublished,
    durationUnit: createCommonDurationUnitI18n(),
    commonForm: createCommonFormI18n(),
    commonLabels,
    commonStatus: createCommonStatusI18n(),
    commonTable: createCommonTableI18n(),
    commonValues: createCommonValuesI18n(),
  };
}
