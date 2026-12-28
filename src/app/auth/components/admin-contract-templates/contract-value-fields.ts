import { Component, computed, input, viewChildren, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';

import { formatContractValue } from '../../../core/domain/client-contracts/contract-value-format';
import type { ContractValueControls } from '../../../core/factories/contract-values-form.factory';
import type { ContractField, ResolvedContractScope } from '../../../core/types/contract-template-configuration';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractTimeInput } from './contract-time-input';

@Component({
  selector: 'app-contract-value-fields',
  imports: [
    ReactiveFormsModule, ContractTimeInput, CheckboxModule, DatePickerModule,
    InputNumberModule, InputTextModule, SelectModule, TextareaModule,
  ],
  templateUrl: './contract-value-fields.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'flex-col-start-stretch gap-md min-w-0' },
})
export class ContractValueFields {
  readonly fields = input.required<readonly ContractField[]>();
  readonly scope = input.required<ResolvedContractScope>();
  readonly numberFieldId = input<string>();
  readonly controls = input.required<ContractValueControls>();
  readonly idPrefix = input.required<string>();
  readonly attempted = input.required<boolean>();
  readonly showCalculationErrors = input.required<boolean>();

  readonly timeInputs = viewChildren(ContractTimeInput);
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly blocks = computed(() => {
    const blocks: { fields: ContractField[]; fullWidth: boolean }[] = [];
    for (const field of this.fields()) {
      const fullWidth = field.kind === 'multiline' || (field.kind === 'checkbox' && !field.rules.calculation);
      const previous = blocks.at(-1);
      if (!previous || fullWidth || previous.fullWidth) {
        blocks.push({ fields: [field], fullWidth });
      } else {
        previous.fields.push(field);
      }
    }
    return blocks;
  });

  protected formatted(field: ContractField): string | null {
    const value = this.scope().values.get(field.id);
    if (value === undefined) return null;
    if (value === null) return this.i18n.values().notProvided;
    if (field.kind === 'checkbox') {
      if (typeof value !== 'boolean') return null;
      return value ? this.i18n.values().yes : this.i18n.values().no;
    }
    return formatContractValue(field, value);
  }
}
