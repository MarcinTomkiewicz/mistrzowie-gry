import { Component, effect, input, output, signal } from '@angular/core';
import { FormsModule, ReactiveFormsModule, type FormControl, type FormRecord } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { IftaLabelModule } from 'primeng/iftalabel';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';

import { IsoDateValue } from '../../../common/iso-date-value/iso-date-value';
import { resolveContractValues } from '../../../core/domain/client-contracts/contract-calculation';
import { isTextFieldKind } from '../../../core/domain/client-contracts/contract-template-validation';
import { createContractValuesForm, emptyContractFieldValue } from '../../../core/factories/contract-values-form.factory';
import type {
  ContractField, ContractTemplateConfiguration, ContractValue, ContractValues,
} from '../../../core/types/contract-template-configuration';
import { formatNumber } from '../../../core/utils/number-format';
import { normalizeText } from '../../../core/utils/normalize-text';
import { isValidDate, toIsoDate } from '../../../core/utils/date';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';

@Component({
  selector: 'app-contract-values-form',
  imports: [
    FormsModule, ReactiveFormsModule, ButtonModule, CheckboxModule, DatePickerModule, IftaLabelModule,
    InputNumberModule, InputTextModule, IsoDateValue, SelectModule, TextareaModule,
  ],
  templateUrl: './contract-values-form.html',
})
export class ContractValuesForm {
  readonly configuration = input.required<ContractTemplateConfiguration>();
  readonly busy = input(false);
  readonly formId = input<string | null>(null);
  readonly submitLabel = input<string | null>(null);
  readonly valuesChange = output<void>();
  readonly submitted = output<ContractValues>();

  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly form = signal(createContractValuesForm([]));
  protected readonly resolved = signal(resolveContractValues([], {}));
  protected readonly formatNumber = formatNumber;
  protected readonly standaloneModel = { standalone: true };

  constructor() {
    effect((cleanup) => {
      const fields = this.configuration().fields;
      const form = createContractValuesForm(fields);
      this.form.set(form);
      this.syncValues(form, fields);
      const subscription = form.valueChanges.subscribe(() => {
        this.syncValues(form, fields);
        this.valuesChange.emit();
      });
      cleanup(() => subscription.unsubscribe());
    });
  }

  protected submit(): void {
    const form = this.form();
    form.markAllAsTouched();
    const { visible, errors, values } = this.resolved();
    if (this.busy() || form.invalid || !visible.length || errors.size) return;
    this.submitted.emit(Object.fromEntries(visible.map(({ id, kind }) =>
      [id, isTextFieldKind(kind) ? normalizeText(values[id]) : values[id]])));
  }

  protected setDate(control: FormControl<ContractValue>, value: unknown): void {
    if (control.disabled) return;
    control.markAsDirty();
    control.setValue(isValidDate(value) ? toIsoDate(value) : null);
  }

  private syncValues(form: FormRecord<FormControl<ContractValue>>, fields: readonly ContractField[]): void {
    const resolved = resolveContractValues(fields, form.getRawValue());
    const { values } = resolved;
    for (const field of fields) {
      const control = form.controls[field.id];
      if (!control) continue;
      if (Object.hasOwn(values, field.id)) {
        if (control.disabled) control.enable({ onlySelf: true, emitEvent: false });
      } else if (control.enabled) {
        control.reset({ value: emptyContractFieldValue(field), disabled: true }, { onlySelf: true, emitEvent: false });
      }
    }
    form.updateValueAndValidity({ emitEvent: false });
    this.resolved.set(resolved);
  }
}
