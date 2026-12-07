import { Component, computed, effect, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';

import type { ContractPlacementForm } from '../../../core/factories/contract-configuration-form.factory';
import type { ContractField, ContractGroup, ContractPlacement } from '../../../core/types/contract-template-configuration';
import { setControlEnabled } from '../../../core/utils/form-controls';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';

@Component({
  selector: 'app-contract-placement-properties',
  imports: [ReactiveFormsModule, ButtonModule, CheckboxModule, InputNumberModule, SelectModule],
  templateUrl: './contract-placement-properties.html',
})
export class ContractPlacementProperties {
  readonly placement = input.required<ContractPlacement>();
  readonly field = input<ContractField>();
  readonly group = input<ContractGroup>();
  readonly fieldLabel = input.required<string>();
  readonly editable = input(false);
  readonly form = input.required<ContractPlacementForm>();
  readonly removed = output<void>();

  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly options = computed(() => this.field()?.options ?? []);
  constructor() {
    effect(() => {
      const { rowIndex, fontSize, minFontSize, multiline, option } = this.form().controls;
      const editable = this.editable();
      for (const control of [rowIndex, fontSize, minFontSize, option]) setControlEnabled(control, editable);
      setControlEnabled(multiline, editable && this.field()?.kind !== 'multiline');
    });
  }
}
