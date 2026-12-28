import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, computed, inject, Injector, input, ChangeDetectionStrategy } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { type FormArray, ReactiveFormsModule } from '@angular/forms';
import { switchMap } from 'rxjs';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { PriceEditor } from '../../../common/price-editor/price-editor';
import { catalogMealTariffs } from '../../../core/domain/commercial-catalog/catalog-logistics';
import {
  type CatalogMealBandForm, createCatalogMealBandForm, mealBandMinimum, toggleNewMealTariff,
} from '../../../core/factories/commercial-catalog/catalog-logistics-policy-form';
import { createCommonFormI18n } from '../../../core/translations/common.i18n';
import type { CatalogDocument, CatalogLogisticsPurpose } from '../../../core/types/commercial-catalog';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-meal-bands',
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, SelectModule, PriceEditor],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-meal-bands.html',
})
export class CatalogMealBands {
  readonly bands = input.required<FormArray<CatalogMealBandForm>>();
  readonly controlId = input.required<string>();
  readonly draft = input.required<CatalogDocument>();
  readonly purpose = input.required<CatalogLogisticsPurpose | null>();
  readonly archived = input.required<boolean>();

  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly events = toSignal(toObservable(this.bands).pipe(switchMap((form) => form.events)));

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly validation = createCommonFormI18n();
  protected readonly options = computed(() => catalogMealTariffs(this.draft())
    .filter(({ purpose }) => purpose === this.purpose())
    .map(({ item, value }) => ({ value, label: this.i18n.tariffLabel(item, value.priceVariantId) })));
  protected readonly rows = computed(() => {
    this.events();
    const bands = this.bands();
    return bands.controls.map((entry, index) => {
      const { selection, maxMinutes } = entry.controls;
      const link = selection.value;
      const item = this.archived() && link ? this.draft().items.find(({ id }) => id === link.itemId) : null;
      return {
        entry, id: this.controlId() + '-' + index, minimum: mealBandMinimum(bands, index),
        invalid: (maxMinutes.touched && maxMinutes.invalid) || (bands.touched && bands.getError('invalidBand') === index),
        history: item?.kind === 'addon' && link ? this.i18n.tariffLabel(item, link.priceVariantId) : null,
      };
    });
  });

  protected add(): void {
    const bands = this.bands();
    if (bands.disabled) return;
    bands.push(createCatalogMealBandForm());
    bands.markAsDirty();
    this.focus(bands.length - 2, 'max');
  }

  protected remove(index: number): void {
    const bands = this.bands();
    if (bands.disabled || bands.length < 2) return;
    bands.removeAt(index);
    if (index === bands.length) bands.at(-1).controls.maxMinutes.reset();
    bands.markAsDirty();
    const target = Math.min(index, bands.length - 1);
    this.focus(target, bands.at(target).controls.newTariff ? 'name' : 'variant');
  }

  protected toggleTariff(index: number): void {
    const band = this.bands().at(index);
    toggleNewMealTariff(band);
    this.focus(index, band.controls.newTariff ? 'name' : 'variant');
  }

  private focus(index: number, field: string): void {
    const id = this.controlId() + '-' + index + '-' + field;
    afterNextRender(() => this.document.getElementById(id)?.focus(), { injector: this.injector });
  }
}
