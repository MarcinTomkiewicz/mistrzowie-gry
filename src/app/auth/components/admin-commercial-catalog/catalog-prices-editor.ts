import { NgTemplateOutlet } from '@angular/common';
import { afterNextRender, Component, computed, inject, Injector, input, signal, viewChildren } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';

import type { MenuItem } from 'primeng/api';
import { AccordionModule } from 'primeng/accordion';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { switchMap } from 'rxjs';

import { ItemEditorActions } from '../../../common/item-editor-actions/item-editor-actions';
import { PriceEditor } from '../../../common/price-editor/price-editor';
import { PriceValue } from '../../../common/price-value/price-value';
import { COMMERCIAL_PAGE_DEFAULT_LOCALE } from '../../../core/configs/commercial-pages.config';
import { PRICE_TYPES } from '../../../core/configs/price.config';
import type { CatalogProductForm } from '../../../core/factories/commercial-catalog/catalog-entry-form';
import {
  createCatalogPriceForm, isCatalogTier, syncCatalogPriceFields, tierUnit, type CatalogPriceForm,
} from '../../../core/factories/commercial-catalog/catalog-price-form';
import { type CatalogFrequencyForm, mapCatalogFrequencyForm } from '../../../core/factories/commercial-catalog/catalog-service-form';
import { mapPriceEditorForm } from '../../../core/factories/price-editor-form.factory';
import {
  CATALOG_CHARGE_MODES, CATALOG_MAX_INTEGER, CATALOG_MAX_PRICES, CATALOG_NUMERIC_PRICE_PARAMETERS,
  CATALOG_PRICE_PERCENTAGE_BASES, CATALOG_PRICE_UNITS,
} from '../../../core/types/commercial-catalog';
import { moveFormArrayControl } from '../../../core/utils/form-controls';
import { DocumentOperations } from '../../common/document-operations/document-operations';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { CatalogFrequencyFields } from './catalog-frequency-fields';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-prices-editor',
  imports: [
    NgTemplateOutlet, ReactiveFormsModule, AccordionModule, ButtonModule, CheckboxModule,
    InputNumberModule, InputTextModule, SelectModule, TableModule, DocumentOperations,
    ResponsiveTableCell, ItemEditorActions, PriceEditor, PriceValue, CatalogFrequencyFields,
  ],
  templateUrl: './catalog-prices-editor.html',
})
export class CatalogPricesEditor {
  readonly prices = input.required<CatalogProductForm['controls']['prices']>();

  private readonly injector = inject(Injector);
  private readonly moveActions = viewChildren(ItemEditorActions);
  private readonly priceEvents = toSignal(toObservable(this.prices).pipe(switchMap((prices) => prices.events)));
  private readonly expandedPrice = signal<string | null>(null);

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly locale = COMMERCIAL_PAGE_DEFAULT_LOCALE;
  protected readonly expandedParameters = signal<string | null>(null);
  protected readonly first = signal(0);
  protected readonly pageSize = signal(5);
  protected readonly expandedRowKeys = computed<Record<string, boolean>>(() => {
    const id = this.expandedPrice();
    return id === null ? {} : { [id]: true };
  });
  protected readonly trackRow = (_index: number, row: { id: string }) => row.id;
  protected readonly maxPrices = CATALOG_MAX_PRICES;
  protected readonly maxInteger = CATALOG_MAX_INTEGER;
  protected readonly isTier = isCatalogTier;
  protected readonly syncFields = syncCatalogPriceFields;
  protected readonly frequency = (form: CatalogFrequencyForm) => form.valid ? mapCatalogFrequencyForm(form) : null;
  protected readonly percentageBases = CATALOG_PRICE_PERCENTAGE_BASES;
  protected readonly optionalFields = CATALOG_NUMERIC_PRICE_PARAMETERS.map((key) => ({
    key, min: key === 'minTravelMinutes' ? 0 : 1,
  }));
  protected readonly options = computed(() => {
    const copy = this.i18n.copy();
    return {
      charge: CATALOG_CHARGE_MODES.map((value) => ({ value, label: copy.chargeModes[value] })),
      periods: catalogOptions(this.i18n.billingPeriods()),
      statuses: catalogOptions(this.i18n.priceStatuses()),
      sources: catalogOptions(this.i18n.tierSources()),
    };
  });
  protected readonly rows = computed(() => {
    this.priceEvents();
    const prices = this.prices();
    const copy = this.i18n.copy();
    const periods = this.i18n.billingPeriods();
    const sources = this.i18n.tierSources();
    const statuses = this.i18n.priceStatuses();
    const removeLabel = this.i18n.actions().removeItem;

    return prices.controls.map((entry, index) => {
      const { id, label, chargeMode, price, billingPeriod, tierMin, tierMax, tierSource, status, primary } = entry.controls;
      const mode = chargeMode.value;
      const source = isCatalogTier(mode) && tierMin.value !== null ? sources[tierSource.value] : null;

      return {
        id: id.value,
        entry,
        name: label.value || copy.priceVariant,
        price: price.valid ? mapPriceEditorForm(price) : null,
        period: billingPeriod.value && periods[billingPeriod.value],
        mode,
        modeLabel: copy.chargeModes[mode],
        modeHelp: copy.chargeHelp[mode],
        range: source ? { source, min: tierMin.value, max: tierMax.value } : null,
        primary: primary.value,
        status: statuses[status.value],
        index,
        menu: [{ label: removeLabel, icon: 'pi pi-demolish', command: () => this.remove(id.value) }] satisfies MenuItem[],
      };
    });
  });

  protected add(): void {
    const prices = this.prices();
    if (prices.disabled || prices.length >= this.maxPrices) return;
    const entry = createCatalogPriceForm();
    prices.push(entry);
    prices.markAsDirty();
    this.showRow(prices.length - 1);
  }

  private remove(id: string): void {
    const prices = this.prices();
    const index = this.priceIndex(id);
    if (prices.disabled || index < 0) return;
    this.collapse(id);
    if (this.expandedParameters() === id) this.expandedParameters.set(null);
    prices.removeAt(index);
    prices.markAsDirty();
    if (this.first() >= prices.length) this.first.set(Math.max(0, this.first() - this.pageSize()));
  }

  protected move(id: string, offset: -1 | 1): void {
    const prices = this.prices();
    const index = this.priceIndex(id);
    const destination = index + offset;
    if (prices.disabled || index < 0 || destination < 0 || destination >= prices.length) return;
    moveFormArrayControl(prices, index, destination);
    this.showPage(destination);
    afterNextRender(() => this.moveActions().find((action) => action.itemId() === id)?.focusMoveAction(offset),
      { injector: this.injector });
  }

  revealInvalidPrice(): void {
    const index = this.prices().controls.findIndex((price) => price.invalid);
    if (index < 0) return;
    const entry = this.prices().at(index);
    const id = entry.controls.id.value;
    this.showRow(index);
    if (entry.hasError('catalogParameters') || this.optionalFields.some(({ key }) => entry.controls[key].invalid)
      || entry.controls.frequency.invalid || entry.controls.maxTravelMinutes.invalid) this.expandedParameters.set(id);
  }

  protected expand(id: string): void {
    this.expandedPrice.set(id);
  }

  protected collapse(id: string): void {
    if (this.expandedPrice() === id) this.expandedPrice.set(null);
  }

  protected selectParameters(id: string, value: string | number | string[] | number[] | null | undefined): void {
    this.expandedParameters.set(value === 'parameters' ? id : null);
  }

  private priceIndex(id: string): number {
    return this.prices().controls.findIndex((entry) => entry.controls.id.value === id);
  }

  private showRow(index: number): void {
    this.showPage(index);
    this.expand(this.prices().at(index).controls.id.value);
  }

  private showPage(index: number): void {
    const size = this.pageSize();
    this.first.set(Math.floor(index / size) * size);
  }

  protected priceTypes(entry: CatalogPriceForm) {
    return isCatalogTier(entry.controls.chargeMode.value) ? FIXED_TYPE : PRICE_TYPES;
  }

  protected billingUnits(entry: CatalogPriceForm) {
    const { chargeMode, tierSource } = entry.controls;
    return isCatalogTier(chargeMode.value) && chargeMode.value !== 'flat'
      ? TIER_UNITS[tierUnit(tierSource.value)] : CATALOG_PRICE_UNITS;
  }
}

const FIXED_TYPE = ['fixed'] as const;
const TIER_UNITS = { facilitator: ['facilitator'], participant: ['participant'] } as const;
