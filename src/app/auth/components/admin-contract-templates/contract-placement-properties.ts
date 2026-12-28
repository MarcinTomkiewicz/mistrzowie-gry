import { Component, computed, effect, input, output, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';

import type { ContractPlacementForm } from '../../../core/factories/contract-configuration-form.factory';
import type { ContractField, ContractGroup, ContractPlacement } from '../../../core/types/contract-template-configuration';
import { setControlEnabled } from '../../../core/utils/form-controls';
import { contractConditionOptions } from './contract-configuration-fields';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';

@Component({
  selector: 'app-contract-placement-properties',
  imports: [ReactiveFormsModule, ButtonModule, CheckboxModule, InputNumberModule, SelectModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-placement-properties.html',
})
export class ContractPlacementProperties {
  readonly placement = input.required<ContractPlacement>();
  readonly field = input.required<ContractField>();
  readonly group = input<ContractGroup>();
  readonly capacity = input<number>();
  readonly conditionFields = input.required<readonly ContractField[]>();
  readonly fieldLabel = input.required<string>();
  readonly editable = input(false);
  readonly form = input.required<ContractPlacementForm>();
  readonly removed = output<void>();

  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly conditionSources = computed(() => this.conditionFields().map(({ id, label }) => ({
    value: id, label: this.i18n.fieldLabel(label),
  })));
  protected readonly conditionValues = computed(() => contractConditionOptions(
    this.conditionFields().find(({ id }) => id === this.placement().visibleWhen?.fieldId), this.i18n.values(),
  ));

  constructor() {
    effect(() => {
      const { rowIndex, fontSize, minFontSize, multiline, option, conditionField, conditionValue } = this.form().controls;
      const editable = this.editable();
      for (const control of [rowIndex, fontSize, minFontSize, option, conditionField, conditionValue]) setControlEnabled(control, editable);
      setControlEnabled(multiline, editable && this.field().kind !== 'multiline');
    });
  }
}
