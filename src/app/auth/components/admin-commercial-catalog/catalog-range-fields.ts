import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { InputNumberModule } from 'primeng/inputnumber';

import type { CatalogRangeForm } from '../../../core/factories/commercial-catalog/catalog-service-form';
import { CATALOG_MAX_INTEGER } from '../../../core/types/commercial-catalog';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-range-fields',
  imports: [ReactiveFormsModule, InputNumberModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let group = form();
    @let id = controlId();
    @let labels = i18n.labels();
    <div class="flex-row-start-start gap-xs min-w-0" [class.flex-wrap]="inlineLabels()">
      <div class="gap-xs min-w-0" [class.flex-row-start-center]="inlineLabels()"
        [class.flex-col-start-stretch]="!inlineLabels()" [class.w-px-100]="!inlineLabels()">
        <label [class.w-px-50]="inlineLabels()" [for]="id + '-min'">{{ labels.from }}</label>
        <p-inputnumber size="small" [class.w-px-100]="inlineLabels()" [fluid]="true"
          [inputId]="id + '-min'" [formControl]="group.controls.min"
          [maxFractionDigits]="0" [min]="1" [max]="maxInteger"
          [invalid]="group.controls.min.touched && group.controls.min.invalid" />
      </div>
      <div class="gap-xs min-w-0" [class.flex-row-start-center]="inlineLabels()"
        [class.flex-col-start-stretch]="!inlineLabels()" [class.w-px-100]="!inlineLabels()">
        <label [class.w-px-50]="inlineLabels()" [for]="id + '-max'">{{ labels.to }}</label>
        <p-inputnumber size="small" [class.w-px-100]="inlineLabels()" [fluid]="true"
          [inputId]="id + '-max'" [formControl]="group.controls.max"
          [maxFractionDigits]="0" [min]="1" [max]="maxInteger"
          [invalid]="group.controls.max.touched && group.controls.max.invalid" />
      </div>
    </div>
    @if (group.invalid && group.touched) {
      <small class="error-text">{{ i18n.copy().serviceParameters.rangeRequired }}</small>
    }
  `,
})
export class CatalogRangeFields {
  readonly form = input.required<CatalogRangeForm>();
  readonly controlId = input.required<string>();
  readonly inlineLabels = input(false);
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly maxInteger = CATALOG_MAX_INTEGER;
}
