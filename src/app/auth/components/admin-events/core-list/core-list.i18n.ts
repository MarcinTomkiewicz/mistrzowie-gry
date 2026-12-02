import { computed, inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

import {
  createCommonActionsI18n,
  createCommonErrorsI18n,
  createCommonEntityStatusesI18n,
  createCommonLabelsI18n,
  createCommonNavI18n,
  createCommonStatusI18n,
  createCommonTableI18n,
  createCommonValuesI18n,
} from '../../../../core/translations/common.i18n';
import { createScopedObjectI18n, createScopedSectionsI18n } from '../../../../core/translations/scoped.i18n';
import type { EventCoreDispositionAction } from '../../../../core/interfaces/i-event-admin';
import type {
  CoreRpcErrorsCopy,
  CoreTableCopy,
  ListActionsCopy,
  ListPageCopy,
  ListToastCopy,
  EventCoreActivationReadbackCopy,
  EventCoreDispositionCopy,
  EventCoreCoverCleanupCopy,
} from '../../../../core/types/i18n/admin-events';
import type { EventGlobalDiagnosticsCopy } from '../../../../core/types/i18n/event-global-draft';

export function createEventCoreListI18n() {
  const transloco = inject(TranslocoService);
  const { page, table, actions, toast, activationReadback, rpcErrors } =
    createScopedSectionsI18n<{
      page: ListPageCopy;
      table: CoreTableCopy;
      actions: ListActionsCopy;
      toast: ListToastCopy;
      activationReadback: EventCoreActivationReadbackCopy;
      rpcErrors: CoreRpcErrorsCopy;
    }>('adminEvents', {
      page: 'list.page',
      table: 'list.table',
      actions: 'list.actions',
      toast: 'list.toast',
      activationReadback: 'list.activationReadback',
      rpcErrors: 'rpcErrors',
    });

  const disposition = createScopedObjectI18n<EventCoreDispositionCopy>('adminEvents', 'list.disposition');
  const commonActions = createCommonActionsI18n();
  return {
    disposition,
    cleanup: createScopedObjectI18n<EventCoreCoverCleanupCopy>('adminEvents', 'list.cleanup'),
    dispositionActions: computed<Record<EventCoreDispositionAction, string>>(() => ({
      delete: commonActions().delete, archive: commonActions().archive, blocked: disposition().unavailable,
    })),
    page,
    table,
    actions,
    toast,
    activationReadback,
    rpcErrors,
    diagnostics: createScopedObjectI18n<EventGlobalDiagnosticsCopy>('adminEvents', 'editor.diagnostics'),
    moreLocations: (count: number): string => transloco.translate<string>(
      'adminEvents.list.table.moreLocations',
      { count },
    ),
    commonActions,
    commonErrors: createCommonErrorsI18n(),
    commonEntityStatuses: createCommonEntityStatusesI18n(),
    commonLabels: createCommonLabelsI18n(),
    commonNav: createCommonNavI18n(),
    commonStatus: createCommonStatusI18n(),
    commonTable: createCommonTableI18n(),
    commonValues: createCommonValuesI18n(),
  };
}
