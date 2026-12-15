import type { ContractSectionError } from '../../../core/types/contract-form-sections';
import type { ContractTemplateStatus } from '../../../core/types/contract-template';
import type { ContractFieldKind, ContractFieldValueError } from '../../../core/types/contract-template-configuration';
import {
  createCommonActionsI18n,
  createCommonEmptyI18n,
  createCommonEntityStatusesI18n,
  createCommonErrorsI18n,
  createCommonFormI18n,
  createCommonLabelsI18n,
  createCommonNavI18n,
  createCommonPdfUploadI18n,
  createCommonStatusI18n,
  createCommonTableI18n,
  createCommonValuesI18n,
} from '../../../core/translations/common.i18n';
import { createScopedSectionsI18n } from '../../../core/translations/scoped.i18n';

export const ADMIN_CONTRACT_TEMPLATES_SCOPE = 'adminContractTemplates';

type Copy = typeof import('../../../../../public/assets/i18n/pl/adminContractTemplates.json');

export function createAdminContractTemplatesI18n() {
  const i18n = {
    ...createScopedSectionsI18n<Omit<Copy, 'catalog'> & { copy: Copy['catalog'] }>(ADMIN_CONTRACT_TEMPLATES_SCOPE, {
      copy: 'catalog',
      calculation: 'calculation',
      familyDeletion: 'familyDeletion',
      familyContext: 'familyContext',
      reassignment: 'reassignment',
      preparation: 'preparation',
      agreement: 'agreement',
      archive: 'archive',
      editor: 'editor',
      sections: 'sections',
      layout: 'layout',
    }),
    ...createCommonPdfUploadI18n(),
    actions: createCommonActionsI18n(),
    empty: createCommonEmptyI18n(),
    entityStatuses: createCommonEntityStatusesI18n(),
    errors: createCommonErrorsI18n(),
    form: createCommonFormI18n(),
    labels: createCommonLabelsI18n(),
    nav: createCommonNavI18n(),
    status: createCommonStatusI18n(),
    table: createCommonTableI18n(),
    values: createCommonValuesI18n(),
  };

  return {
    ...i18n,
    sectionError: (error: ContractSectionError) => {
      switch (error) {
        case 'sessionExpired':
        case 'accessDenied':
        case 'concurrentModification': return i18n.errors()[error];
        default: return i18n.sections()[error];
      }
    },
    templateStatusLabel: (status: ContractTemplateStatus) => {
      const { active, inactive, withdrawn } = i18n.entityStatuses();
      switch (status) {
        case 'staged': return inactive.masculine;
        case 'active': return active.masculine;
        case 'retired': return withdrawn.masculine;
      }
    },
    fieldKindLabel: (kind: ContractFieldKind) => kind === 'date' || kind === 'time' || kind === 'email'
      ? i18n.labels()[kind] : i18n.form().field.kinds[kind],
    fieldLabel: (label: string) => label.trim()
      ? label.replace(/^(Data podpisania) \u2013 (Spółka|Rodzic)$/u, '$1 - $2')
      : i18n.editor().unnamedField,
    fieldValueError: (error: ContractFieldValueError): string => {
      switch (error) {
        case 'required': return i18n.form().required;
        case 'email': return i18n.form().invalidEmail;
        case 'invalid': return i18n.form().invalid;
        default: return i18n.preparation().fieldErrors[error];
      }
    },
  };
}
