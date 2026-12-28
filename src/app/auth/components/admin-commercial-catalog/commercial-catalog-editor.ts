import { Component, computed, DestroyRef, inject, input, output, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { isMealTariffPolicy } from '../../../core/domain/commercial-catalog/catalog-prices';
import {
  createCatalogAddonForm, createCatalogCategoryForm, createCatalogProductForm,
  mapCatalogAddonForm, mapCatalogCategoryForm, mapCatalogProductForm, syncCatalogAddonPolicy,
} from '../../../core/factories/commercial-catalog/catalog-entry-form';
import { syncCatalogPriceFields } from '../../../core/factories/commercial-catalog/catalog-price-form';
import { syncCatalogServiceParametersForm } from '../../../core/factories/commercial-catalog/catalog-service-parameter-form';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { CatalogCategory, CatalogEntryChange, CatalogIssue } from '../../../core/types/commercial-catalog';
import { CatalogItemFields, type CatalogItemSelection } from './catalog-item-fields';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

export type CatalogSelection = ({ kind: 'category'; entry: CatalogCategory | null } | CatalogItemSelection) & { revision: number };

@Component({
  selector: 'app-commercial-catalog-editor',
  imports: [ReactiveFormsModule, ButtonModule, DialogModule, InputTextModule, SelectModule, CatalogItemFields],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-catalog-editor.html',
})
export class CommercialCatalogEditor {
  private readonly facade = inject(CommercialCatalogFacade);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(UiToast);
  private readonly fields = viewChild(CatalogItemFields);

  readonly selection = input.required<CatalogSelection>();
  readonly categories = input.required<readonly CatalogCategory[]>();
  readonly closed = output<void>();
  readonly saved = output<void>();

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly saving = this.facade.saving;
  protected readonly issue = signal<CatalogIssue | null>(null);
  protected readonly taxOptions = computed(() => catalogOptions(this.i18n.copy().tax));
  protected readonly logistics = computed(() => {
    const selection = this.selection();
    return selection.kind === 'addon' && selection.area === 'logistics';
  });
  protected readonly editor = computed(() => {
    const selection = this.selection();
    switch (selection.kind) {
      case 'category': return { ...selection, form: createCatalogCategoryForm(selection.entry) };
      case 'product':
        return { ...selection, form: createCatalogProductForm(selection.entry, selection.initialCategoryId, selection.servicePresets) };
      case 'addon':
        return { ...selection, form: createCatalogAddonForm(selection.entry, selection.area, selection.servicePresets) };
    }
  });
  protected readonly categorySummary = computed(() => {
    const selection = this.selection();
    const snapshot = this.facade.snapshot();
    if (selection.kind !== 'category' || !selection.entry || !snapshot) return null;

    const { id } = selection.entry;
    return {
      products: snapshot.items.filter((item) => item.kind === 'product' && item.categoryId === id && !item.data.archived).length,
      rules: snapshot.rules.filter((rule) => rule.categoryId === id && !rule.data.archived).length,
    };
  });
  protected readonly title = computed(() => {
    const copy = this.i18n.copy();
    const selection = this.selection();
    const { entry, kind } = selection;
    if (kind === 'category') return entry ? copy.editCategory : copy.createCategory;
    if (kind === 'addon') {
      if (!entry) return this.i18n.createLabels()[selection.area];
      return `${this.logistics() ? copy.editTariff : copy.editAddon} - ${entry.data.name}`;
    }
    return entry ? `${copy.editProduct} - ${entry.data.name}` : copy.createProduct;
  });

  protected submit(): void {
    if (this.saving() || this.issue()?.kind === 'conflict') return;
    const editor = this.editor();
    const { form } = editor;
    form.markAllAsTouched();
    if (form.invalid) {
      this.fields()?.revealInvalidTab();
      return;
    }
    if (form.pristine) return;

    this.issue.set(null);
    let change: CatalogEntryChange;
    try {
      switch (editor.kind) {
        case 'category':
          change = { kind: editor.kind, entry: mapCatalogCategoryForm(editor.form, editor.entry) };
          break;
        case 'product':
          change = { kind: editor.kind, entry: mapCatalogProductForm(editor.form, editor.entry) };
          break;
        case 'addon':
          change = { kind: editor.kind, entry: mapCatalogAddonForm(editor.form, editor.entry) };
          break;
      }
    } catch {
      form.setErrors({ catalogMapping: true });
      this.toast.danger({ summary: this.i18n.copy().validation.invalid });
      return;
    }
    form.disable();
    this.facade.save(editor.revision, change).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((issue) => {
      if (issue) {
        this.issue.set(issue);
        form.enable();
        if (editor.kind !== 'category') {
          syncCatalogServiceParametersForm(editor.form.controls.parameters);
          editor.form.controls.prices.controls.forEach(syncCatalogPriceFields);
        }
        if (editor.kind === 'addon') syncCatalogAddonPolicy(editor.form);
        if (issue.kind === 'requiredDescription') this.fields()?.selectTab('data');
        if (issue.kind === 'relations' && change.kind === 'addon') {
          const policyError = this.logistics() && !isMealTariffPolicy(change.entry.data.addonPolicy);
          this.fields()?.selectTab(policyError ? 'service' : 'prices');
        }
        this.toast.danger({ summary: this.i18n.copy().errors[issue.kind], detail: issue.detail });
      } else {
        this.saved.emit();
      }
    });
  }

  protected close(): void {
    if (!this.saving()) this.closed.emit();
  }
}
