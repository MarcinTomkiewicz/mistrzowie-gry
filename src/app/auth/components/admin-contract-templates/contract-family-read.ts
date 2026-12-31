import {
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { forkJoin, map } from 'rxjs';

import { createContractFamilySnapshot } from '../../../core/domain/client-contracts/contract-family-snapshot';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import { CommercialCatalogAdmin } from '../../../core/services/commercial-catalog/commercial-catalog-admin';
import type { ContractFamily } from '../../../core/types/contract-template';
import type { ContractFamilyContextSnapshot } from '../../../core/types/contract-template-catalog-state';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { contractAccessError } from './contract-section-errors';
import { ContractTemplatesFacade } from './contract-templates-facade';

export function injectContractFamilySnapshotRead() {
  const api = inject(AdminContractTemplates);
  const commercial = inject(CommercialCatalogAdmin);
  return (families: readonly ContractFamily[]) =>
    forkJoin({
      list: api.listFamilyContexts(),
      catalog: commercial.get(),
    }).pipe(
      map(({ list, catalog }) =>
        createContractFamilySnapshot(families, list, catalog),
      ),
    );
}

export function injectContractFamilyRead(
  stale: () => string,
  paused: () => boolean = () => false,
) {
  const catalog = inject(ContractTemplatesFacade);
  const read = injectContractFamilySnapshotRead();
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
      read(families).subscribe({
        next: (snapshot) => {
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
