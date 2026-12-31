import { computed, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, defer, EMPTY, map, of, tap } from 'rxjs';

import {
  matchesContractSectionSave,
  matchesContractSectionTarget,
} from '../../../core/domain/client-contracts/contract-form-sections';
import { equalJson } from '../../../core/domain/client-contracts/contract-template-validation';
import {
  createContractFormSectionsForm,
  resetContractFormSections,
  setContractSectionFields,
} from '../../../core/factories/contract-form-sections.factory';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type {
  ContractFormSection,
  ContractFormSectionsState,
  ContractSectionError,
} from '../../../core/types/contract-form-sections';
import type { ContractConfiguration } from '../../../core/types/contract-template';
import type { MutationReview } from '../../../core/types/contract-template-catalog-state';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { contractSectionError } from './contract-section-errors';

@Injectable()
export class ContractSectionsController {
  private readonly api = inject(AdminContractTemplates);
  private readonly generation = inject(ContractPreparationFacade);
  private readonly toast = inject(UiToast);
  private readonly i18n = createAdminContractTemplatesI18n();
  readonly form = createContractFormSectionsForm();
  private readonly lastRead = signal<ContractFormSectionsState | null>(null);
  readonly readError = signal<ContractSectionError | null>(null);
  readonly writeError = signal<ContractSectionError | null>(null);
  readonly review = signal<{
    kind: MutationReview;
    previous: ContractFormSectionsState;
    sent: readonly ContractFormSection[];
  } | null>(null);
  readonly draft = toSignal(
    this.form.valueChanges.pipe(
      tap(() => {
        this.writeError.set(null);
        this.generation.invalidate();
      }),
      map(() => this.form.getRawValue().sections),
    ),
    { initialValue: this.form.getRawValue().sections },
  );
  readonly state = computed(() => (this.readError() ? null : this.lastRead()));
  readonly dirty = computed(() => {
    const state = this.state();
    return (
      !!this.review() || (!!state && !equalJson(this.draft(), state.sections))
    );
  });
  readonly confirmed = computed(() => {
    const state = this.lastRead();
    return state && state.state !== 'stale' ? state : null;
  });

  constructor() {
    this.generation.bindExample(this.confirmed);
  }

  load(target: ContractConfiguration, preserveDraft = false) {
    const previous = this.lastRead();
    if (previous && !matchesContractSectionTarget(previous, target))
      this.lastRead.set(null);
    this.readError.set(null);
    this.writeError.set(null);
    if (!preserveDraft) this.review.set(null);
    return defer(() =>
      this.api.getFormSections(target, { mode: 'catalog', document_id: null }),
    ).pipe(
      tap((state) => {
        this.lastRead.set(state);
        setContractSectionFields(this.form, target.configuration?.fields ?? []);
        const review = this.review();
        if (
          !review ||
          (review.kind === 'unknown' &&
            matchesContractSectionSave(review.previous, review.sent, state))
        ) {
          this.discard();
        }
      }),
      catchError((error: unknown) => {
        this.readError.set(contractSectionError(error));
        return of(null);
      }),
    );
  }

  discard(): void {
    const state = this.state();
    if (!state) return;
    this.review.set(null);
    resetContractFormSections(this.form, state.sections);
  }

  keepDraft(): void {
    if (this.state()?.canEditSections) this.review.set(null);
  }

  canSave(): boolean {
    return (
      this.form.valid &&
      !this.review() &&
      !!this.state()?.canEditSections &&
      (this.dirty() || this.state()?.state === 'stale')
    );
  }

  save(target: ContractConfiguration) {
    const state = this.state();
    if (!state || !this.canSave()) return EMPTY;
    this.writeError.set(null);
    const sent = this.form.getRawValue().sections;
    return this.api.saveFormSections(target, state, sent).pipe(
      tap((saved) => {
        this.lastRead.set(saved);
        resetContractFormSections(this.form, saved.sections);
        this.toast.success({ summary: this.i18n.status().changesSaved });
      }),
      catchError((error: unknown) => {
        const reason = contractSectionError(error);
        const conflict = reason === 'concurrentModification';
        if (
          !conflict &&
          reason !== 'invalidResponse' &&
          reason !== 'readFailed'
        ) {
          this.writeError.set(reason);
          return EMPTY;
        }
        this.review.set({
          kind: conflict ? 'conflict' : 'unknown',
          previous: state,
          sent,
        });
        throw error;
      }),
    );
  }
}
