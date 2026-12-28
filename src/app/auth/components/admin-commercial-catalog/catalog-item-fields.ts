import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { switchMap } from 'rxjs';

import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TabsModule } from 'primeng/tabs';

import type { CatalogAddonArea } from '../../../core/configs/commercial-catalog.config';
import {
  catalogChargeModes, catalogQuantitySources, isIncludedVariant,
} from '../../../core/domain/commercial-catalog/catalog-prices';
import { compareCatalogSettlementParties } from '../../../core/domain/commercial-catalog/catalog-settlement-parties';
import { syncCatalogAddonPolicy, type CatalogAddonForm, type CatalogProductForm } from '../../../core/factories/commercial-catalog/catalog-entry-form';
import { catalogVariantOptions } from '../../../core/factories/commercial-catalog/catalog-price-form';
import type { CatalogRuleForm } from '../../../core/factories/commercial-catalog/catalog-rule-form';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import {
  CATALOG_MAX_INTEGER, CATALOG_VARIANT_PARAMETER_KEYS, type CatalogAddon, type CatalogCategory, type CatalogProduct,
} from '../../../core/types/commercial-catalog';
import type { CatalogServicePreset } from '../../../core/types/catalog-service-parameters';
import { CatalogContextDescriptions } from './catalog-context-descriptions';
import { CatalogContextPrices } from './catalog-context-prices';
import { CatalogDescriptionsEditor } from './catalog-descriptions-editor';
import { CatalogPricesEditor } from './catalog-prices-editor';
import { CatalogServiceParameters } from './catalog-service-parameters';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

export type CatalogItemSelection =
  | { kind: 'product'; entry: CatalogProduct | null; initialCategoryId?: string | null; servicePresets: readonly CatalogServicePreset[] }
  | { kind: 'addon'; area: CatalogAddonArea; entry: CatalogAddon | null; servicePresets: readonly CatalogServicePreset[] };

export type CatalogItemEditor =
  | (Extract<CatalogItemSelection, { kind: 'product' }> & { form: CatalogProductForm })
  | (Extract<CatalogItemSelection, { kind: 'addon' }> & { form: CatalogAddonForm });
type ItemTab = 'data' | 'service' | 'prices';

@Component({
  selector: 'app-catalog-item-fields',
  imports: [
    NgTemplateOutlet, ReactiveFormsModule, ButtonModule, CheckboxModule, InputNumberModule, InputTextModule, MultiSelectModule,
    SelectModule, TabsModule, CatalogDescriptionsEditor, CatalogPricesEditor, CatalogServiceParameters,
    CatalogContextDescriptions, CatalogContextPrices,
  ],
  templateUrl: './catalog-item-fields.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'd-contents' },
})
export class CatalogItemFields {
  private readonly facade = inject(CommercialCatalogFacade);
  private readonly descriptionsEditor = viewChild(CatalogDescriptionsEditor);
  private readonly pricesEditor = viewChild(CatalogPricesEditor);

  readonly editor = input.required<CatalogItemEditor>();
  readonly categories = input<readonly CatalogCategory[]>([]);
  readonly rule = input<CatalogRuleForm | null>(null);

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly activeTab = linkedSignal<CatalogItemEditor, ItemTab>({
    source: this.editor,
    computation: () => 'data',
  });
  protected readonly maxInteger = CATALOG_MAX_INTEGER;
  protected readonly syncAddonPolicy = syncCatalogAddonPolicy;
  protected readonly chargeModes = catalogChargeModes;
  protected readonly logistics = computed(() => {
    const selection = this.editor();
    return selection.kind === 'addon' && selection.area === 'logistics';
  });
  protected readonly hasInheritedDescriptions = computed(() =>
    this.rule()?.inherited.descriptions.some(({ archived }) => !archived));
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

  protected clearDescriptions(): void {
    const descriptions = this.rule()?.form.controls.entry.controls.descriptions;
    if (!descriptions?.enabled) return;
    descriptions.clear();
    descriptions.markAsDirty();
  }

  selectTab(tab: string | number | undefined): void {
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
    return this.rule()?.form.hasError('catalogIncludedQuantity') || this.rule()?.form.hasError('catalogUnavailableDefault') ||
      parameters.invalid || settlementPartyIds.invalid || (editor.kind === 'addon'
      && (editor.form.controls.addonPolicy.invalid || editor.form.hasError('catalogAvailability') ||
        editor.form.hasError('catalogStandardPaid') || editor.form.hasError('catalogQuantitySource') ||
        editor.form.hasError('catalogIncludedVariant')));
  }

  revealInvalidTab(): void {
    const editor = this.editor();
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
