import { computed, type Signal } from '@angular/core';

import type {
  commercial,
  price,
} from '../../../../public/assets/i18n/pl/common.json';
import type {
  CommonAccessibilityTranslations,
  CommonActionsTranslations,
  CommonCommercialTranslations,
  CommonCtaTranslations,
  CommonDurationUnitTranslations,
  CommonEmptyTranslations,
  CommonErrorsTranslations,
  CommonFormFileUploadTranslations,
  CommonFormTranslations,
  CommonInfoTranslations,
  CommonLabelsTranslations,
  CommonLegalTranslations,
  CommonNavTranslations,
  CommonQuestionsTranslations,
  CommonSeoTranslations,
  CommonSocialTranslations,
  CommonStatusTranslations,
  CommonTableTranslations,
  CommonValuesTranslations,
} from '../types/i18n/common';
import type {
  CommonEntityStatusesTranslations,
  CommonStatusPhrasesTranslations,
} from '../types/i18n/entity-statuses';
import type { RichContentEditorTranslations } from '../types/i18n/rich-content-editor';
import type { PriceTranslations } from '../types/i18n/price';
import type { AppRoleLabels } from '../types/app-role';
import { createScopedObjectI18n } from './scoped.i18n';

function createCommonScopeSignal<T>(key: string) {
  return createScopedObjectI18n<T>('common', key);
}

export function createCommonAccessibilityI18n() {
  return createCommonScopeSignal<CommonAccessibilityTranslations>(
    'accessibility',
  );
}

export function createCommonActionsI18n() {
  return createCommonScopeSignal<CommonActionsTranslations>('actions');
}

export function createCommonAppRolesI18n() {
  return createCommonScopeSignal<AppRoleLabels>('appRoles');
}

export function createCommonCommercialI18n(): Signal<CommonCommercialTranslations> {
  return createCommonScopeSignal<typeof commercial>('commercial');
}

export function createCommonCtaI18n() {
  return createCommonScopeSignal<CommonCtaTranslations>('cta');
}

export function createCommonDurationUnitI18n() {
  return createCommonScopeSignal<CommonDurationUnitTranslations>(
    'durationUnit',
  );
}

export function createCommonEmptyI18n() {
  return createCommonScopeSignal<CommonEmptyTranslations>('empty');
}

export function createCommonEntityStatusesI18n() {
  return createCommonScopeSignal<CommonEntityStatusesTranslations>(
    'entityStatuses',
  );
}

export function createCommonStatusPhrasesI18n() {
  return createCommonScopeSignal<CommonStatusPhrasesTranslations>(
    'statusPhrases',
  );
}

export function createCommonErrorsI18n() {
  return createCommonScopeSignal<CommonErrorsTranslations>('errors');
}

export function createCommonFormI18n() {
  return createCommonScopeSignal<CommonFormTranslations>('form');
}

export function createCommonPdfUploadI18n() {
  const pdfUpload = createCommonScopeSignal<
    CommonFormFileUploadTranslations['pdf']
  >('form.fileUpload.pdf');

  return {
    pdfUpload,
    fileUploadTexts: computed(() => {
      const { choose, drop, formats } = pdfUpload();
      return { chooseLabel: choose, dropLabel: drop, formatsLabel: formats };
    }),
  };
}

export function createCommonInfoI18n() {
  return createCommonScopeSignal<CommonInfoTranslations>('info');
}

export function createCommonLegalI18n() {
  return createCommonScopeSignal<CommonLegalTranslations>('legal');
}

export function createCommonNavI18n() {
  return createCommonScopeSignal<CommonNavTranslations>('nav');
}

export function createCommonQuestionsI18n() {
  return createCommonScopeSignal<CommonQuestionsTranslations>('questions');
}

export function createCommonLabelsI18n() {
  return createCommonScopeSignal<CommonLabelsTranslations>('labels');
}

export function createCommonPriceI18n(): Signal<PriceTranslations> {
  return createCommonScopeSignal<typeof price>('price');
}

export function createCommonRichContentEditorI18n() {
  return createCommonScopeSignal<RichContentEditorTranslations>(
    'richContentEditor',
  );
}

export function createCommonSeoI18n() {
  return createCommonScopeSignal<CommonSeoTranslations>('seo');
}

export function createCommonSocialI18n() {
  return createCommonScopeSignal<CommonSocialTranslations>('social');
}

export function createCommonStatusI18n() {
  return createCommonScopeSignal<CommonStatusTranslations>('status');
}

export function createCommonTableI18n() {
  return createCommonScopeSignal<CommonTableTranslations>('table');
}

export function createCommonValuesI18n() {
  return createCommonScopeSignal<CommonValuesTranslations>('values');
}
