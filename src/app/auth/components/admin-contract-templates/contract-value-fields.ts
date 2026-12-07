import { Component, computed, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { IftaLabelModule } from 'primeng/iftalabel';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';

import { formatContractValue } from '../../../core/domain/client-contracts/contract-value-format';
import type { ContractValueControls } from '../../../core/factories/contract-values-form.factory';
import type { ContractField, ResolvedContractScope } from '../../../core/types/contract-template-configuration';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';

@Component({
  selector: 'app-contract-value-fields',
  imports: [
    ReactiveFormsModule, CheckboxModule, DatePickerModule, IftaLabelModule,
    InputNumberModule, InputTextModule, SelectModule, TextareaModule,
  ],
  templateUrl: './contract-value-fields.html',
})
export class ContractValueFields {
  readonly fields = input.required<readonly ContractField[]>();
  readonly scope = input.required<ResolvedContractScope>();
  readonly controls = input.required<ContractValueControls>();
  readonly idPrefix = input.required<string>();

  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly visible = computed(() => {
    const visibleIds = new Set(this.scope().visible.map(({ id }) => id));
    return this.fields().filter(({ id }) => visibleIds.has(id));
  });

  protected formatted(field: ContractField): string {
    const value = this.scope().values.get(field.id);
    if (value === undefined || value === null) return '';
    if (typeof value === 'boolean') return value ? this.i18n.values().yes : this.i18n.values().no;
    return formatContractValue(field, value) ?? '';
  }
}
