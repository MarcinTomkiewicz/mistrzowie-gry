import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { switchMap } from 'rxjs';

import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TabsModule } from 'primeng/tabs';

import type { CatalogAddonArea } from '../../../core/configs/commercial-catalog.config';
import {
  catalogChargeModes, catalogQuantitySources, isIncludedVariant, isMealTariffPolicy,
} from '../../../core/domain/commercial-catalog/catalog-prices';
import { compareCatalogSettlementParties } from '../../../core/domain/commercial-catalog/catalog-settlement-parties';
import {
  createCatalogAddonForm, createCatalogCategoryForm, createCatalogProductForm,
  mapCatalogAddonForm, mapCatalogCategoryForm, mapCatalogProductForm, syncCatalogAddonPolicy,
  type CatalogAddonForm, type CatalogProductForm,
} from '../../../core/factories/commercial-catalog/catalog-entry-form';
import { catalogVariantOptions, syncCatalogPriceFields } from '../../../core/factories/commercial-catalog/catalog-price-form';
import { syncCatalogServiceParametersForm } from '../../../core/factories/commercial-catalog/catalog-service-parameter-form';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import {
  CATALOG_MAX_INTEGER, CATALOG_VARIANT_PARAMETER_KEYS, type CatalogAddon, type CatalogCategory, type CatalogEntryChange, type CatalogIssue, type CatalogProduct,
} from '../../../core/types/commercial-catalog';
import type { CatalogServicePreset } from '../../../core/types/catalog-service-parameters';
import { CatalogDescriptionsEditor } from './catalog-descriptions-editor';
import { CatalogPricesEditor } from './catalog-prices-editor';
import { CatalogServiceParameters } from './catalog-service-parameters';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

export type CatalogSelection = (
  | { kind: 'category'; entry: CatalogCategory | null }
  | { kind: 'product'; entry: CatalogProduct | null; initialCategoryId?: string | null; servicePresets: readonly CatalogServicePreset[] }
  | { kind: 'addon'; area: CatalogAddonArea; entry: CatalogAddon | null; servicePresets: readonly CatalogServicePreset[] }
) & { revision: number };

type CatalogItemEditor =
  | (Extract<CatalogSelection, { kind: 'product' }> & { form: CatalogProductForm })
  | (Extract<CatalogSelection, { kind: 'addon' }> & { form: CatalogAddonForm });
type ItemTab = 'data' | 'service' | 'prices';

@Component({
  selector: 'app-commercial-catalog-editor',
  imports: [
    NgTemplateOutlet, ReactiveFormsModule, ButtonModule, CheckboxModule, DialogModule, InputNumberModule, InputTextModule,
    MultiSelectModule, SelectModule, TabsModule, CatalogDescriptionsEditor, CatalogPricesEditor, CatalogServiceParameters,
  ],
  templateUrl: './commercial-catalog-editor.html',
})
export class CommercialCatalogEditor {
  private readonly facade = inject(CommercialCatalogFacade);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(UiToast);
  private readonly descriptionsEditor = viewChild(CatalogDescriptionsEditor);
  private readonly pricesEditor = viewChild(CatalogPricesEditor);

  readonly selection = input.required<CatalogSelection>();
  readonly categories = input.required<readonly CatalogCategory[]>();
  readonly closed = output<void>();
  readonly saved = output<void>();

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly saving = this.facade.saving;
  protected readonly issue = signal<CatalogIssue | null>(null);
  protected readonly activeTab = signal<ItemTab>('data');
  protected readonly maxInteger = CATALOG_MAX_INTEGER;
  protected readonly syncAddonPolicy = syncCatalogAddonPolicy;
  protected readonly chargeModes = catalogChargeModes;
  protected readonly taxOptions = computed(() => catalogOptions(this.i18n.copy().tax));
  protected readonly logistics = computed(() => {
    const selection = this.selection();
    return selection.kind === 'addon' && selection.area === 'logistics';
  });
  protected readonly classificationOptions = computed(() => catalogOptions(this.i18n.copy().addonClassifications)
    .filter(({ value }) => value !== 'logistics'));
  protected readonly availabilityOptions = computed(() => catalogOptions(this.i18n.copy().availability)
    .filter(({ value }) => !this.logistics() || value !== 'included'));
  protected readonly agreementOptions = computed(() => catalogOptions(this.i18n.agreementPeriods()));
  protected readonly parameterOptions = computed(() => CATALOG_VARIANT_PARAMETER_KEYS
    .map((value) => ({ value, label: this.i18n.copy()[value] })));
  protected readonly definitions = computed(() => {
    const state = this.facade.state();
    return state.status === 'ready' ? state.value.draft.descriptionDefinitions : [];
  });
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
    switch (selection.kind) {
      case 'category': return { ...selection, form: createCatalogCategoryForm(selection.entry) };
      case 'product':
        return { ...selection, form: createCatalogProductForm(selection.entry, selection.initialCategoryId, selection.servicePresets) };
      case 'addon':
        return { ...selection, form: createCatalogAddonForm(selection.entry, selection.area, selection.servicePresets) };
    }
  });
  private readonly formEvents = toSignal(toObservable(this.editor).pipe(switchMap(({ form }) => form.events)));
  protected readonly quantityOptions = computed(() => {
    this.formEvents();
    const editor = this.editor();
    if (editor.kind !== 'addon') return [];
    const { classification, addonPolicy } = editor.form.controls;
    const availability = addonPolicy.controls.availability.value;
    if (!classification.value || !availability) return [];
    const sources = catalogQuantitySources(classification.value, availability);
    return sources.map((value) => ({ value, label: this.i18n.quantitySources()[value] }));
  });
  protected readonly includedOptions = computed(() => {
    this.formEvents();
    const editor = this.editor();
    return editor.kind === 'addon'
      ? catalogVariantOptions(editor.form.controls.prices, isIncludedVariant, this.i18n.copy().priceVariant) : [];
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
      if (editor.kind !== 'category') this.revealInvalidTab(editor);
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
        if (issue.kind === 'requiredDescription') this.activeTab.set('data');
        if (issue.kind === 'relations' && change.kind === 'addon') {
          const policyError = this.logistics() && !isMealTariffPolicy(change.entry.data.addonPolicy);
          this.activeTab.set(policyError ? 'service' : 'prices');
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

  protected tabInvalid(editor: CatalogItemEditor, tab: ItemTab): boolean {
    const { name, descriptions, prices, parameters, settlementPartyIds } = editor.form.controls;
    if (tab === 'data') {
      if (name.invalid || descriptions.invalid) return true;
      return editor.kind === 'product' ? editor.form.controls.categoryId.invalid
        : editor.form.controls.classification.invalid || editor.form.hasError('catalogClassification');
    }
    if (tab === 'prices') return prices.invalid || editor.form.hasError('catalogClientProvidedPrices') ||
      editor.form.hasError('catalogChargeMode') || editor.form.hasError('catalogVariantPermissions');
    return parameters.invalid || settlementPartyIds.invalid || (editor.kind === 'addon'
      && (editor.form.controls.addonPolicy.invalid || editor.form.hasError('catalogAvailability') ||
        editor.form.hasError('catalogStandardPaid') || editor.form.hasError('catalogQuantitySource') ||
        editor.form.hasError('catalogIncludedVariant')));
  }

  private revealInvalidTab(editor: CatalogItemEditor): void {
    const tabs: ItemTab[] = ['data', 'service', 'prices'];
    const invalid = tabs.find((tab) => this.tabInvalid(editor, tab));
    if (!invalid) return;
    this.activeTab.set(invalid);
    if (invalid === 'data' && editor.form.controls.descriptions.invalid) {
      this.descriptionsEditor()?.revealInvalidDescription();
    }
    if (invalid === 'prices') this.pricesEditor()?.revealInvalidPrice();
  }
}
