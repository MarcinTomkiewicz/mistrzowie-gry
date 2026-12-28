import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';

import {
  type CatalogFrequencyForm, mapCatalogFrequencyForm, syncCatalogFrequencyForm,
} from '../../../core/factories/commercial-catalog/catalog-service-form';
import { CATALOG_FREQUENCY_UNITS, type CatalogFrequency } from '../../../core/types/catalog-service-parameters';
import { CATALOG_MAX_INTEGER } from '../../../core/types/commercial-catalog';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-frequency-fields',
  imports: [ReactiveFormsModule, CheckboxModule, InputNumberModule, SelectModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let group = form().controls;
    @let value = group.value.controls;
    @let id = controlId();
    @let labels = i18n.labels();
    @let periods = i18n.serviceUnits();
    <div class="mg-grid-2 gap-md w-100">
      <div class="flex-row-start-center gap-xs">
        <p-checkbox [inputId]="id" [binary]="true" [formControl]="group.included" (onChange)="sync(form())" />
        <label [for]="id">{{ labels.frequency }}</label>
      </div>
      <div class="flex-col-start-stretch gap-xs min-w-0">
        <div class="flex-row-start-end flex-wrap gap-xs min-w-0">
          <div class="flex-col-start-stretch gap-xs w-px-150 max-w-full">
            <label [for]="id + '-count'">{{ labels.meetingCount }}</label>
            <p-inputnumber size="small" [fluid]="true" [inputId]="id + '-count'" [formControl]="value.count"
              [maxFractionDigits]="0" [min]="1" [max]="maxInteger" [invalid]="value.count.touched && value.count.invalid" />
          </div>
          <div class="flex-col-start-stretch gap-xs w-px-100 max-w-full">
            <label [for]="id + '-interval'">{{ labels.every }}</label>
            <p-inputnumber size="small" [fluid]="true" [inputId]="id + '-interval'" [formControl]="value.interval"
              [maxFractionDigits]="0" [min]="1" [max]="maxInteger"
              [invalid]="value.interval.touched && value.interval.invalid" />
          </div>
          <div class="flex-col-start-stretch gap-xs w-px-150 max-w-full">
            <label [id]="id + '-unit-label'" [for]="id + '-unit'">{{ periods.week }} / {{ periods.month }}</label>
            <p-select size="small" class="w-100" [inputId]="id + '-unit'" [formControl]="value.unit"
              [ariaLabelledBy]="id + '-unit-label'" [options]="units()" optionLabel="label" optionValue="value" appendTo="body"
              [invalid]="value.unit.touched && value.unit.invalid" />
          </div>
        </div>
        <small class="muted-text min-h-lines-1">
          @if (cadence(); as frequency) {
            {{ i18n.frequencyLabel(frequency) }}
          } @else if (group.included.enabled && group.included.value) {
            {{ i18n.copy().serviceParameters.example.replace('{{value}}', i18n.frequencyLabel(example)) }}
          }
        </small>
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
  protected readonly example: CatalogFrequency = { count: 2, interval: 1, unit: 'week' };
  protected cadence() {
    const form = this.form();
    return form.invalid ? null : mapCatalogFrequencyForm(form);
  }

  protected readonly units = computed(() => {
    const labels = this.i18n.serviceUnits();
    return CATALOG_FREQUENCY_UNITS.map((value) => ({ value, label: labels[value] }));
  });
}
