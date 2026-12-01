import { FormControl, FormRecord, Validators, type ValidatorFn } from '@angular/forms';

import { toScaledFieldValue } from '../domain/client-contracts/contract-decimal';
import {
  findContractOption, isNumericFieldKind, isTextFieldKind,
} from '../domain/client-contracts/contract-template-validation';
import type { ContractField, ContractValue } from '../types/contract-template-configuration';
import { normalizeText } from '../utils/normalize-text';
import { isoDateValidator } from '../validators/form-value.validator';
import { requiredTrimmedValidator } from '../validators/required-trimmed.validator';

export function createContractValuesForm(fields: readonly ContractField[]): FormRecord<FormControl<ContractValue>> {
  return new FormRecord(Object.fromEntries(fields.filter(({ rules }) => !rules.calculation).map((field) => [
    field.id,
    new FormControl<ContractValue>(emptyContractFieldValue(field), validators(field)),
  ])));
}

export function emptyContractFieldValue(field: ContractField): ContractValue {
  return field.kind === 'checkbox' ? false : null;
}

function validators(field: ContractField): ValidatorFn[] {
  const rules: ValidatorFn[] = [];
  if (field.required) {
    rules.push(field.kind === 'checkbox' ? Validators.requiredTrue :
      isTextFieldKind(field.kind) ? requiredTrimmedValidator() : Validators.required);
  }
  if (field.kind === 'email') rules.push((control) => normalizeText(control.value) === null ? null : Validators.email(control));
  if (field.kind === 'date') rules.push(isoDateValidator());
  if (field.kind === 'select') {
    rules.push(({ value }) => value === null || findContractOption(field, value) !== undefined
      ? null : { option: true });
  }
  const { minLength, maxLength } = field.rules;
  if (minLength !== undefined || maxLength !== undefined) {
    rules.push(({ value }) => {
      const text = normalizeText(value);
      if (text === null) return null;
      const length = [...text].length;
      return (minLength !== undefined && length < minLength) || (maxLength !== undefined && length > maxLength)
        ? { length: true } : null;
    });
  }
  if (isNumericFieldKind(field.kind)) {
    rules.push(({ value }) => value === null || toScaledFieldValue(value, field.rules) !== null
      ? null : { numeric: true });
  }
  return rules;
}
