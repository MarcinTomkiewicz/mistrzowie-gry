import {
  DestroyRef,
  effect,
  inject,
  linkedSignal,
  type Signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Subscription } from 'rxjs';

import { AdminContractCatalog } from '../../../core/services/admin-contract-templates/admin-contract-catalog';
import { Platform } from '../../../core/services/platform/platform';
import type { ContractCatalogTermsRequest } from '../../../core/types/contract-catalog-request';
import type { ContractTermsResolution } from '../../../core/types/contract-terms-form';
import { EdgeFunctionError } from '../../../core/types/edge-function-error';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { contractAccessError } from './contract-section-errors';

export function injectContractTermsResolution(
  candidate: Signal<ContractCatalogTermsRequest | null>,
) {
  const facade = inject(ContractPreparationFacade);
  const api = inject(AdminContractCatalog);
  const platform = inject(Platform);
  const destroyRef = inject(DestroyRef);
  let pending: Subscription | undefined;

  // Invalidate synchronously, including before the cancellation effect can run.
  const result = linkedSignal<ContractTermsResolution>(() => {
    candidate();
    return { status: 'idle' };
  });

  effect(() => {
    candidate();
    untracked(() => {
      if (result().status === 'idle') pending?.unsubscribe();
      facade.invalidate();
    });
  });

  function resolve(): void {
    const source = facade.template();
    const request = candidate();
    const state = result();
    if (
      !request ||
      source.status !== 'linked' ||
      !platform.isBrowser ||
      destroyRef.destroyed ||
      (state.status !== 'idle' && state.status !== 'failed')
    )
      return;
    pending?.unsubscribe();
    result.set({ status: 'loading' });
    pending = api
      .resolveTerms(source.context.templateId, request)
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe({
        next: (terms) => {
          if (candidate() === request)
            result.set({ status: 'resolved', request, terms });
        },
        error: (error: unknown) => {
          if (candidate() !== request) return;
          // Edge reports both domain rejection and stale dependencies as CONFLICT.
          const code = error instanceof EdgeFunctionError ? error.code : null;
          result.set({
            status: 'failed',
            error:
              code === 'CONFLICT'
                ? 'conflict'
                : code === 'NOT_FOUND'
                  ? 'unavailable'
                  : (contractAccessError(error) ?? 'failed'),
          });
        },
      });
  }

  function confirm(): boolean {
    const state = result();
    if (state.status !== 'resolved' || candidate() !== state.request)
      return false;
    result.set({ ...state, status: 'confirmed' });
    return true;
  }

  return { state: result.asReadonly(), resolve, confirm };
}
