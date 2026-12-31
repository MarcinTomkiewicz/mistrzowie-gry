import {
  Component,
  computed,
  signal,
  DestroyRef,
  effect,
  inject,
  untracked,
  viewChild,
  ChangeDetectionStrategy,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { disabled, form, FormField, validate } from '@angular/forms/signals';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { filter, map, type Observable, of } from 'rxjs';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import {
  contractPreparationContexts,
  contractPreparationOptions,
} from '../../../core/domain/client-contracts/contract-preparation-selection';
import { Platform } from '../../../core/services/platform/platform';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import type {
  ContractPreparationContext,
  ContractPreparationSelection,
} from '../../../core/types/contract-preparation-selection';
import { ReadError } from '../../common/read-error/read-error';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractAgreementActions } from './contract-agreement-actions';
import { injectContractFamilyRead } from './contract-family-read';
import { ContractGeneratedPdf } from './contract-generated-pdf';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractTemplatesFacade } from './contract-templates-facade';
import { ContractTerms } from './contract-terms';
import { ContractValuesForm } from './contract-values-form';

@Component({
  selector: 'app-contract-preparation',
  imports: [
    ButtonModule,
    FormField,
    ReadError,
    SelectModule,
    LoadingOverlay,
    ContractValuesForm,
    ContractTerms,
    ContractGeneratedPdf,
    ContractAgreementActions,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-preparation.html',
})
export class ContractPreparation {
  protected readonly facade = inject(ContractPreparationFacade);
  protected readonly catalog = inject(ContractTemplatesFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly wrap = {
    label: { class: 'text-wrap-anywhere' },
    optionLabel: { class: 'text-wrap-anywhere' },
  };
  protected readonly links = injectContractFamilyRead(
    () => this.i18n.errors().concurrentModification,
    () => !!this.facade.editId(),
  );
  private readonly criteria = signal<ContractPreparationSelection>({
    categoryId: null,
    product: null,
    familyId: null,
  });
  private readonly contexts = computed(() => {
    const snapshot = this.links.snapshot();
    return snapshot
      ? contractPreparationContexts(
          snapshot,
          this.catalog.families(),
          this.catalog.templates(),
        )
      : undefined;
  });
  protected readonly readError = computed(() => {
    if (this.catalog.loadFailed()) return this.i18n.copy().loadFailed;
    if (this.contexts() === null)
      return this.i18n.errors().concurrentModification;
    return this.links.readError();
  });
  protected readonly options = computed(() => {
    if (this.catalog.loading() || this.catalog.loadFailed()) return null;
    const snapshot = this.links.snapshot();
    const contexts = this.contexts();
    return snapshot && contexts
      ? contractPreparationOptions(contexts, snapshot, this.criteria())
      : null;
  });
  // A context retains its identity across criteria changes, never across catalog reads.
  private readonly acceptedSelection =
    signal<ContractPreparationContext | null>(null);
  protected readonly currentSelection = computed(() => {
    if (this.facade.editId()) return true;
    const accepted = this.acceptedSelection();
    return !!accepted && this.options()?.selected === accepted;
  });
  protected readonly currentContext = computed(
    () => this.currentSelection() && this.facade.template().status === 'ready',
  );
  protected readonly staleDraft = computed(() => {
    const accepted = this.acceptedSelection();
    return (
      !!accepted && !!this.options() && !this.contexts()?.includes(accepted)
    );
  });
  protected readonly products = computed(() => {
    const options = this.options();
    if (!options) return [];
    return [
      ...(options.categoryOnly
        ? [
            {
              value: { id: null },
              label: this.i18n.familyContext().categoryOnly,
            },
          ]
        : []),
      ...options.products.map(({ id, data }) => ({
        value: { id },
        label: data.name,
      })),
    ];
  });
  protected readonly selection = form(this.criteria, (path) => {
    disabled(path, () => this.facade.contextLocked() || !this.options());
    disabled(path.product, () => !this.products().length);
    validate(path, () =>
      this.options()?.selected ? null : { kind: 'incompleteSelection' },
    );
  });
  protected readonly canClear = computed(() => {
    const { categoryId, familyId, product } = this.criteria();
    return !!(categoryId || familyId || product);
  });
  private readonly values = viewChild(ContractValuesForm);
  private readonly terms = viewChild(ContractTerms);
  private readonly details = viewChild(ContractAgreementActions);
  private readonly confirm = inject(UiConfirm);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    this.facade.save.bindContext(this.currentContext, this.destroyRef);
    effect((cleanup) => {
      if (this.facade.editId() || this.facade.contextLocked()) return;
      const options = this.options();
      untracked(() => {
        const previous = this.acceptedSelection();
        const target = options?.selected ?? null;
        if (previous === target) return;
        if (previous) this.facade.invalidate();
        if (!options) {
          const status = this.facade.template().status;
          if (status !== 'ready' && status !== 'linked') {
            this.acceptedSelection.set(null);
            this.facade.load(null, null);
          }
          return;
        }

        const decision = this.guardUnsavedChanges().subscribe((accepted) => {
          if (
            this.facade.editId() ||
            this.facade.contextLocked() ||
            this.options() !== options
          )
            return;
          if (accepted) {
            this.acceptedSelection.set(target);
            this.facade.load(target, this.links.snapshot());
          } else if (previous && !this.staleDraft()) {
            this.selection().reset({
              categoryId: null,
              product:
                previous.categoryId === null
                  ? null
                  : { id: previous.productId },
              familyId: previous.family.family_id,
            });
          }
        });
        cleanup(() => decision.unsubscribe());
      });
    });
    const platform = inject(Platform);
    effect((onCleanup) => {
      if (!this.facade.save.blocksExit() && !this.dirty()) return;
      onCleanup(
        platform.onWindow('beforeunload', (event) => {
          event.preventDefault();
          event.returnValue = '';
        }),
      );
    });
  }

  guardUnsavedChanges(): Observable<boolean> {
    if (this.facade.save.blocksExit()) return of(false);
    if (!this.dirty()) return of(true);
    const { discardChanges, cancel } = this.i18n.actions();
    return this.confirm
      .modalDecision({
        header: discardChanges,
        position: 'top',
        message: this.i18n.preparation().discardDraft,
        acceptLabel: discardChanges,
        rejectLabel: cancel,
        acceptSeverity: 'danger',
      })
      .pipe(
        map((accepted) => accepted && !this.facade.save.blocksExit()),
        takeUntilDestroyed(this.destroyRef),
      );
  }

  protected clearSelection(): void {
    this.selection().reset({ categoryId: null, product: null, familyId: null });
  }

  protected cancelEdit(): void {
    this.afterDiscard(() => {
      this.facade.reset();
      this.catalog.refresh();
    });
  }

  protected reload(): void {
    this.afterDiscard(() => this.facade.reload());
  }

  private afterDiscard(action: () => void): void {
    this.guardUnsavedChanges().pipe(filter(Boolean)).subscribe(action);
  }

  private dirty(): boolean {
    return (
      this.facade.save.state().status !== 'saved' &&
      (!!this.values()?.dirty() ||
        !!this.details()?.dirty() ||
        !!this.terms()?.dirty())
    );
  }
}
