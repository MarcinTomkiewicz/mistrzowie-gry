import type { Signal } from '@angular/core';
import type { IMenu } from '../../interfaces/i-menu';
import type { CatalogCooperationUnit } from '../catalog-service-parameters';
import type { CatalogPolicy } from '../commercial-catalog';
import type { PluralNumberTranslations } from '../number-format';

type CommonCopy =
  typeof import('../../../../../public/assets/i18n/pl/common.json');

export type CommonCtaTranslations = CommonCopy['cta'];
export type CommonActionsTranslations = CommonCopy['actions'];
export type CommonValuesTranslations = CommonCopy['values'];
export type CommonLabelsTranslations = CommonCopy['labels'];
export type CommonDurationUnitTranslations = CommonCopy['durationUnit'];
export type CommonTableTranslations = CommonCopy['table'];
export type CommonNavTranslations = CommonCopy['nav'];
export type CommonSocialTranslations = CommonCopy['social'];
export type CommonLegalTranslations = CommonCopy['legal'];
export type CommonAccessibilityTranslations = CommonCopy['accessibility'];
export type CommonStatusTranslations = CommonCopy['status'];
export type CommonEmptyTranslations = CommonCopy['empty'];
export type CommonInfoTranslations = CommonCopy['info'];
export type CommonErrorsTranslations = CommonCopy['errors'];
export type CommonSeoTranslations = CommonCopy['seo'];
export type CommonQuestionsTranslations = CommonCopy['questions'];

export type CommonCommercialTranslations = {
  fields: CommonCopy['commercial']['fields'];
  addonAvailability: Record<CatalogPolicy['availability'], string>;
  meetingForms: PluralNumberTranslations;
  periodForms: Record<CatalogCooperationUnit, PluralNumberTranslations>;
};

export type CommonFormTranslations = CommonCopy['form'];
export type CommonFormConsentTranslations = CommonFormTranslations['consent'];
export type CommonFormFileUploadTranslations =
  CommonFormTranslations['fileUpload'];

export type CommonStatusPagesTranslations = CommonCopy['statusPages'];
export type CommonStatusPageTranslations = Record<
  keyof CommonStatusPagesTranslations[keyof CommonStatusPagesTranslations],
  string
>;

export type SessionDialogI18n = {
  actions: Signal<CommonActionsTranslations>;
};

export type CommonNavMenuItem = IMenu & {
  label: string;
  children?: CommonNavMenuItem[];
};
