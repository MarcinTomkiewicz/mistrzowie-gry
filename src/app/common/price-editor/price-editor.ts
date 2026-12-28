import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { IftaLabelModule } from 'primeng/iftalabel';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import {
  ACTUAL_COST_BASES,
  BILLING_UNITS,
  PERCENTAGE_BASES,
  PRICE_TYPES,
} from '../../core/configs/price.config';
import {
  createCommonLabelsI18n,
  createCommonPriceI18n,
} from '../../core/translations/common.i18n';
import type { PriceEditorForm } from '../../core/types/price-editor-form';
import type { BillingUnit, PercentageBasis, PriceType } from '../../core/types/price';

@Component({
  selector: 'app-price-editor',
  imports: [
    ReactiveFormsModule,
    NgTemplateOutlet,
    IftaLabelModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './price-editor.html',
})
export class PriceEditor {
  readonly form = input.required<PriceEditorForm>();
  readonly controlId = input.required<string>();
  readonly priceTypes = input<readonly PriceType[]>(PRICE_TYPES);
  readonly billingUnits = input<readonly BillingUnit[]>(BILLING_UNITS);
  readonly percentageBases = input<readonly PercentageBasis[]>(PERCENTAGE_BASES);
  readonly precisePercentage = input(false);
  readonly compact = input(false);

  protected readonly i18n = createCommonPriceI18n();
  protected readonly labels = createCommonLabelsI18n();
  protected readonly priceTypeOptions = computed(() => {
    const labels = this.i18n().editor.types;

    return this.priceTypes().map((value) => ({
      value,
      label: labels[value],
    }));
  });
  protected readonly billingUnitOptions = computed(() => {
    const labels = this.i18n().editor.billingUnits;

    return this.billingUnits().map((value) => ({
      value,
      label: value === 'event' || value === 'session' || value === 'day' || value === 'facilitator'
        ? this.labels()[value]
        : labels[value],
    }));
  });
  protected readonly percentageBasisOptions = computed(() => {
    const editor = this.i18n().editor;

    return this.percentageBases().map((value) => ({
      value,
      label: value === 'base_service'
        ? editor.percentageBases.base_service
        : value === 'facilitator' ? this.labels().facilitator : editor.billingUnits[value],
    }));
  });
  protected readonly actualCostBasisOptions = computed(() => {
    const labels = this.i18n().editor.actualCostBases;

    return ACTUAL_COST_BASES.map((value) => ({
      value,
      label: labels[value],
    }));
  });
}
