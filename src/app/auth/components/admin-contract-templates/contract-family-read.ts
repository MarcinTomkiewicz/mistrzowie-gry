import {
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { forkJoin } from 'rxjs';

import { createContractFamilySnapshot } from '../../../core/domain/client-contracts/contract-family-snapshot';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import { CommercialCatalogAdmin } from '../../../core/services/commercial-catalog/commercial-catalog-admin';
import type { ContractFamilyContextSnapshot } from '../../../core/types/contract-template-catalog-state';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { contractAccessError } from './contract-section-errors';
import { ContractTemplatesFacade } from './contract-templates-facade';

export function injectContractFamilyRead(
  stale: () => string,
  paused: () => boolean = () => false,
) {
  const catalog = inject(ContractTemplatesFacade);
  const api = inject(AdminContractTemplates);
  const commercial = inject(CommercialCatalogAdmin);
  const i18n = createAdminContractTemplatesI18n();
  const started = signal(false);
  const data = signal<ContractFamilyContextSnapshot | null>(null);
  const error = signal<string | null>(null);

  afterNextRender(() => {
    if (!paused()) catalog.refresh();
    started.set(true);
  });

  effect((cleanup) => {
    data.set(null);
    error.set(null);
    if (!started() || paused() || catalog.loading() || catalog.loadFailed())
      return;
    const families = catalog.families();
    const request = untracked(() =>
      forkJoin({
        list: api.listFamilyContexts(),
        catalog: commercial.get(),
      }).subscribe({
        next: ({ list, catalog }) => {
          const snapshot = createContractFamilySnapshot(
            families,
            list,
            catalog,
          );
          if (snapshot) data.set(snapshot);
          else error.set(stale());
        },
        error: (failure: unknown) => {
          const access = contractAccessError(failure);
          error.set(
            access ? i18n.errors()[access] : i18n.familyContext().loadFailed,
          );
        },
      }),
    );
    cleanup(() => request.unsubscribe());
  });

  return {
    snapshot: data.asReadonly(),
    readError: error.asReadonly(),
    loading: computed(
      () => !paused() && !data() && !error() && !catalog.loadFailed(),
    ),
  };
}
