import { Component, computed, DestroyRef, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { AutoFocus } from 'primeng/autofocus';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { IftaLabelModule } from 'primeng/iftalabel';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { filter, map, type Observable, of, switchMap } from 'rxjs';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { CONTRACT_LABEL_LIMIT } from '../../../core/configs/client-contracts.config';
import { contractFamilyMode, nextContractFamilyKey } from '../../../core/domain/client-contracts/contract-families';
import { isContractFamilyLabel, isContractLabel, trimContractFamilyLabel } from '../../../core/domain/client-contracts/contract-template-validation';
import { Platform } from '../../../core/services/platform/platform';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import type { ContractFamilyContext } from '../../../core/types/contract-family-context';
import type { ContractFamily } from '../../../core/types/contract-template';
import type { ContractFamilyDialog, ContractFamilyRow } from '../../../core/types/contract-template-catalog-state';
import { setControlEnabled } from '../../../core/utils/form-controls';
import { ReadError } from '../../common/read-error/read-error';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractFamilyContextsFacade } from './contract-family-contexts-facade';
import { ContractFamilyProducts } from './contract-family-products';
import { ContractFamilyReadState } from './contract-family-read-state';
import { ContractFamilyTable } from './contract-family-table';
import { ContractTemplatesFacade } from './contract-templates-facade';

@Component({
  selector: 'app-contract-families',
  imports: [
    ReactiveFormsModule, AutoFocus, ButtonModule, CheckboxModule, DialogModule, IftaLabelModule, InputTextModule,
    MultiSelectModule, SelectModule, LoadingOverlay, ReadError, ContractFamilyProducts, ContractFamilyReadState, ContractFamilyTable,
  ],
  providers: [ContractFamilyContextsFacade],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-families.html',
})
export class ContractFamilies {
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirm = inject(UiConfirm);
  protected readonly catalog = inject(ContractTemplatesFacade);
  protected readonly links = inject(ContractFamilyContextsFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly nameLimit = CONTRACT_LABEL_LIMIT;
  protected readonly familyDialog = signal<ContractFamilyDialog | null>(null);
  protected readonly familyName = new FormControl('', {
    nonNullable: true,
    validators: ({ value }) => {
      const validate = this.familyDialog()?.mode === 'rename' ? isContractFamilyLabel : isContractLabel;
      return typeof value === 'string' && validate(this.familyLabel(value)) ? null : { label: true };
    },
  });
  protected readonly familyForm = new FormGroup({ name: this.familyName });
  protected readonly familyForRename = computed(() => {
    const dialog = this.familyDialog();
    if (dialog?.mode !== 'rename') return undefined;
    const { family } = dialog;
    const latest = this.catalog.familiesByKey().get(family.family);
    if (latest?.family_id !== family.family_id) return undefined;
    return this.catalog.renameIssue() ? latest : family;
  });
  protected readonly rows = computed<ContractFamilyRow[]>(() => {
    const snapshot = this.links.snapshot();
    const active = new Map(this.catalog.templates().filter(({ status }) => status === 'active')
      .map(({ family, original_filename }) => [family, original_filename]));
    const { blockers } = this.i18n.familyDeletion();
    return this.catalog.families().map((family) => {
      const context = snapshot?.contexts.get(family.family_id);
      return {
        family,
        deletionReasons: family.delete_blockers.map((code) => blockers[code]),
        template: active.get(family.family),
        mapping: snapshot && context ? {
          mode: this.modeLabel(context),
          category: context.categoryId === null || context.categoryStatus === 'unlinked' ? null
            : this.linkLabel(context.categoryId, snapshot.categoriesById.get(context.categoryId)?.data.name, context.categoryStatus),
          products: context.products.map(({ productId, status }) =>
            this.linkLabel(productId, snapshot.productsById.get(productId)?.data.name, status)),
        } : undefined,
      };
    });
  });
  protected readonly current = computed(() => {
    const id = this.links.editing()?.context.familyId;
    return this.rows().find(({ family }) => family.family_id === id);
  });

  constructor() {
    effect(() => setControlEnabled(this.familyName, this.catalog.canAct()));
    const platform = inject(Platform);
    effect((cleanup) => {
      if (!this.catalog.saving() && !this.links.changed()) return;
      cleanup(platform.onWindow('beforeunload', (event) => {
        event.preventDefault();
        event.returnValue = '';
      }));
    });
  }

  guardUnsavedChanges(): Observable<boolean> {
    if (this.catalog.saving()) return of(false);
    if (!this.links.changed()) return of(true);
    const { discardChanges, cancel } = this.i18n.actions();
    return this.confirm.modalDecision({
      header: discardChanges, position: 'top', message: this.i18n.editor().discardDraft,
      acceptLabel: discardChanges, rejectLabel: cancel, acceptSeverity: 'danger',
    }).pipe(map((accepted) => accepted && !this.catalog.saving()), takeUntilDestroyed(this.destroyRef));
  }

  protected closeMapping(): void {
    this.guardUnsavedChanges().pipe(filter(Boolean)).subscribe(() => this.links.close());
  }

  protected openFamilyDialog(dialog: ContractFamilyDialog): void {
    if (!this.catalog.canAct()) return;
    this.catalog.clearRenameIssue();
    this.familyDialog.set(dialog);
    this.familyName.reset(dialog.mode === 'rename' ? dialog.family.label : '');
  }

  protected closeFamilyDialog(): void {
    if (!this.catalog.saving()) this.familyDialog.set(null);
  }

  protected saveFamily(): void {
    if (!this.canSaveFamily()) return;
    const label = this.familyLabel();
    const current = this.familyForRename();
    if (current) {
      this.catalog.renameFamily(current, label).pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.familyDialog.set(null));
      return;
    }
    const key = nextContractFamilyKey(label, this.catalog.familiesByKey());
    this.closeFamilyDialog();
    this.catalog.createFamily(key, label).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  protected canSaveFamily(): boolean {
    if (!this.catalog.canAct() || this.familyName.invalid) return false;
    const mode = this.familyDialog()?.mode;
    const current = this.familyForRename();
    return mode === 'create' || (mode === 'rename' && !!current && this.familyLabel() !== current.label);
  }

  private familyLabel(label: string = this.familyName.value): string {
    return this.familyDialog()?.mode === 'rename' ? trimContractFamilyLabel(label) : label.trim();
  }

  protected confirmFamilyDeletion(family: ContractFamily): void {
    if (!this.catalog.canAct() || !family.can_delete) return;
    const message = this.i18n.familyDeletion().confirm.replace('{{label}}', () => family.label);
    this.catalog.confirmDeletion(message).pipe(
      switchMap(() => this.catalog.deleteFamily(family)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
  }

  private modeLabel(context: ContractFamilyContext): string {
    const mode = contractFamilyMode(context.categoryId, context.allowCategoryOnly, context.products.length);
    if (mode === null) throw new TypeError('Invalid contract family mapping');
    return mode === 'unlinked' ? this.i18n.values().unlinked : this.i18n.familyContext()[mode];
  }

  private linkLabel(id: string, name: string | undefined, status: ContractFamilyContext['products'][number]['status']): string {
    if (status === 'available') {
      if (name === undefined) throw new TypeError('Missing published contract family reference');
      return name;
    }
    const label = status === 'archived' ? this.i18n.values().archived : this.i18n.familyContext()[status];
    return (name ? name + ' - ' : '') + id + ' - ' + label;
  }
}
