import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TabsModule } from 'primeng/tabs';

import { compareCatalogSettlementParties } from '../../../core/domain/commercial-catalog/catalog-settlement-parties';
import {
  createCatalogCategoryForm, createCatalogProductForm, mapCatalogCategoryForm, mapCatalogProductForm,
  type CatalogProductForm,
} from '../../../core/factories/commercial-catalog/catalog-entry-form';
import { syncCatalogPriceFields } from '../../../core/factories/commercial-catalog/catalog-price-form';
import { syncCatalogProductParametersForm } from '../../../core/factories/commercial-catalog/catalog-product-parameter-form';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import {
  type CatalogCategory, type CatalogEntryChange, type CatalogIssue, type CatalogProduct,
} from '../../../core/types/commercial-catalog';
import type { CatalogServicePreset } from '../../../core/types/catalog-service-parameters';
import { CatalogDescriptionsEditor } from './catalog-descriptions-editor';
import { CatalogPricesEditor } from './catalog-prices-editor';
import { CatalogProductParameters } from './catalog-product-parameters';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

export type CatalogSelection = (
  | { kind: 'category'; entry: CatalogCategory | null }
  | { kind: 'product'; entry: CatalogProduct | null; initialCategoryId?: string | null; servicePresets: readonly CatalogServicePreset[] }
) & { revision: number };

type ProductTab = 'data' | 'service' | 'prices';

@Component({
  selector: 'app-commercial-catalog-editor',
  imports: [
    NgTemplateOutlet, ReactiveFormsModule, ButtonModule, DialogModule,
    InputTextModule, SelectModule, TabsModule, CatalogDescriptionsEditor, CatalogPricesEditor, CatalogProductParameters,
    MultiSelectModule,
  ],
  templateUrl: './commercial-catalog-editor.html',
})
export class CommercialCatalogEditor {
  private readonly facade = inject(CommercialCatalogFacade);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(UiToast);
  private readonly pricesEditor = viewChild(CatalogPricesEditor);

  readonly selection = input.required<CatalogSelection>();
  readonly categories = input.required<readonly CatalogCategory[]>();
  readonly closed = output<void>();
  readonly saved = output<void>();

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly saving = this.facade.saving;
  protected readonly issue = signal<CatalogIssue | null>(null);
  protected readonly activeTab = signal<ProductTab>('data');
  protected readonly taxOptions = computed(() => catalogOptions(this.i18n.copy().tax));
  protected readonly categoryOptions = computed(() => this.categories().filter(({ data }) => !data.archived)
    .map(({ id, data }) => ({ value: id, label: data.name })));
  protected readonly settlementPartyOptions = computed(() => {
    const state = this.facade.state();
    return state.status === 'ready'
      ? state.value.draft.settlementParties.filter(({ data }) => !data.archived)
        .sort(compareCatalogSettlementParties).map(({ id, data }) => ({ id, name: data.name }))
      : [];
  });
  protected readonly editor = computed(() => {
    const selection = this.selection();
    return selection.kind === 'category'
      ? { ...selection, form: createCatalogCategoryForm(selection.entry) }
      : { ...selection, form: createCatalogProductForm(selection.entry, selection.initialCategoryId, selection.servicePresets) };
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
    const { entry, kind } = this.selection();
    if (kind === 'category') return entry ? copy.editCategory : copy.createCategory;
    return entry ? `${copy.editProduct} - ${entry.data.name}` : copy.createProduct;
  });

  protected submit(): void {
    if (this.saving() || this.issue()?.kind === 'conflict') return;
    const editor = this.editor();
    const { form } = editor;
    form.markAllAsTouched();
    if (form.invalid) {
      if (editor.kind === 'product') this.revealInvalidTab(editor.form);
      return;
    }
    if (form.pristine) return;

    this.issue.set(null);
    let change: CatalogEntryChange;
    try {
      change = editor.kind === 'category'
        ? { kind: editor.kind, entry: mapCatalogCategoryForm(editor.form, editor.entry) }
        : { kind: editor.kind, entry: mapCatalogProductForm(editor.form, editor.entry) };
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
        if (editor.kind === 'product') {
          syncCatalogProductParametersForm(editor.form.controls.parameters);
          editor.form.controls.prices.controls.forEach(syncCatalogPriceFields);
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

  protected selectTab(tab: string | number | undefined): void {
    if (tab === 'data' || tab === 'service' || tab === 'prices') this.activeTab.set(tab);
  }

  protected tabInvalid(form: CatalogProductForm, tab: ProductTab): boolean {
    const { name, categoryId, descriptions, prices, ...service } = form.controls;
    if (tab === 'data') return name.invalid || categoryId.invalid || descriptions.invalid;
    if (tab === 'prices') return prices.invalid;
    return Object.values(service).some((control) => control.invalid);
  }

  private revealInvalidTab(form: CatalogProductForm): void {
    const tabs: ProductTab[] = ['data', 'service', 'prices'];
    const invalid = tabs.find((tab) => this.tabInvalid(form, tab));
    if (!invalid) return;
    this.activeTab.set(invalid);
    if (invalid === 'prices') this.pricesEditor()?.revealInvalidPrice();
  }
}
