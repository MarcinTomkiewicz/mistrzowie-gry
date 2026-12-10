import { Component, computed, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';

import {
  type CatalogFrequencyForm, mapCatalogFrequencyForm, syncCatalogFrequencyForm,
} from '../../../core/factories/commercial-catalog/catalog-service-form';
import { CATALOG_FREQUENCY_UNITS } from '../../../core/types/catalog-service-parameters';
import { CATALOG_MAX_INTEGER } from '../../../core/types/commercial-catalog';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-frequency-fields',
  imports: [ReactiveFormsModule, CheckboxModule, InputNumberModule, SelectModule],
  template: `
    @let group = form().controls;
    @let value = group.value.controls;
    @let id = controlId();
    @let copy = i18n.copy();
    <div class="flex-col-start-stretch gap-sm">
      <div class="flex-row-start-center gap-xs">
        <p-checkbox [inputId]="id" [binary]="true" [formControl]="group.included" (onChange)="sync(form())" />
        <label [for]="id">{{ copy.frequency }}</label>
      </div>
      <div class="flex-row-start-end flex-wrap gap-sm min-w-0">
        <div class="flex-col-start-stretch gap-xs w-px-150 max-w-full">
          <label [for]="id + '-count'">{{ copy.frequencyCount }}</label>
          <p-inputnumber size="small" [fluid]="true" [inputId]="id + '-count'" [formControl]="value.count"
            [maxFractionDigits]="0" [min]="1" [max]="maxInteger" [invalid]="value.count.touched && value.count.invalid" />
        </div>
        <div class="flex-col-start-stretch gap-xs max-w-full min-w-0">
          <label [for]="id + '-interval'">{{ copy.serviceParameters.every }}</label>
          <div class="flex-row-start-center gap-xs min-w-0">
            <p-inputnumber size="small" class="w-px-100 min-w-0" [fluid]="true"
              [inputId]="id + '-interval'" [formControl]="value.interval" [maxFractionDigits]="0" [min]="1" [max]="maxInteger"
              [invalid]="value.interval.touched && value.interval.invalid" />
            <p-select size="small" class="w-px-150 min-w-0" [inputId]="id + '-unit'" [formControl]="value.unit"
              [ariaLabel]="copy.serviceParameters.unit" [options]="units()" optionLabel="label" optionValue="value"
              appendTo="body" [invalid]="value.unit.touched && value.unit.invalid" />
          </div>
        </div>
        @if (cadence(); as frequency) {
          <small class="muted-text">{{ i18n.frequencyLabel(frequency) }}</small>
        }
      </div>
    </div>
  `,
})
export class CatalogFrequencyFields {
  readonly form = input.required<CatalogFrequencyForm>();
  readonly controlId = input.required<string>();
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly maxInteger = CATALOG_MAX_INTEGER;
  protected readonly sync = syncCatalogFrequencyForm;
  protected cadence() {
    const form = this.form();
    return form.invalid ? null : mapCatalogFrequencyForm(form);
  }

  protected readonly units = computed(() => {
    const labels = this.i18n.serviceUnits();
    return CATALOG_FREQUENCY_UNITS.map((value) => ({ value, label: labels[value] }));
  });
}
