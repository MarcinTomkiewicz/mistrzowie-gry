import {
  createCommonActionsI18n,
  createCommonNavI18n,
} from '../../../core/translations/common.i18n';
import { createScopedObjectI18n } from '../../../core/translations/scoped.i18n';
import type { UserMenuTranslations } from '../../../core/types/i18n/auth';

export function createUserMenuPanelI18n() {
  return {
    userMenu: createScopedObjectI18n<UserMenuTranslations>('auth', 'userMenu'),
    commonActions: createCommonActionsI18n(),
    commonNav: createCommonNavI18n(),
  };
}
