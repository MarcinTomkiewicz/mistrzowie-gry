import {
  FormControl,
  FormGroup,
  ValidatorFn,
  Validators,
} from '@angular/forms';

import {
  COMMERCIAL_CONSTANT_TOKEN_PATTERN,
  COMMERCIAL_NESTED_TOKEN_PATTERN,
  type CommercialConstantAdminItem,
  type CommercialConstantSavePayload,
  type CommercialConstantValueType,
} from '../types/commercial-constant-admin';
import type {
  CommercialConstantDurationUnit,
  CommercialConstantEditorForm,
} from '../types/commercial-constant-editor-form';
import { setControlEnabled } from '../utils/form-controls';
import { integerValidator } from '../validators/form-value.validator';
import { requiredTrimmedValidator } from '../validators/required-trimmed.validator';

const requiredTextValidators = [
  Validators.required,
  requiredTrimmedValidator(),
];

export function createCommercialConstantEditorForm(): CommercialConstantEditorForm {
  const form = new FormGroup({
    token: new FormControl('', {
      nonNullable: true,
      validators: [
        ...requiredTextValidators,
        control => COMMERCIAL_CONSTANT_TOKEN_PATTERN.test(String(control.value).trim())
          ? null : { pattern: true },
      ],
    }),
    label: new FormControl('', {
      nonNullable: true,
      validators: requiredTextValidators,
    }),
    valueType: new FormControl<CommercialConstantValueType>('duration', {
      nonNullable: true,
      validators: Validators.required,
    }),
    numericValue: new FormControl<number | null>(null),
    textValue: new FormControl('', { nonNullable: true }),
    durationUnit: new FormControl<CommercialConstantDurationUnit>('minutes', {
      nonNullable: true,
    }),
  });

  syncCommercialConstantValueValidators(form);
  return form;
}

export function resetCommercialConstantEditorForm(
  form: CommercialConstantEditorForm,
  constant: CommercialConstantAdminItem | null,
): void {
  const durationUnit = getInitialDurationUnit(constant);

  form.reset(
    {
      token: constant?.token ?? '',
      label: constant?.label ?? '',
      valueType: constant?.valueType ?? 'duration',
      numericValue: getInitialNumericValue(constant, durationUnit),
      textValue: constant?.valueType === 'text' ? constant.draftValue : '',
      durationUnit,
    },
    { emitEvent: false },
  );

  syncCommercialConstantValueValidators(form);
}

export function setCommercialConstantEditorAccess(
  form: CommercialConstantEditorForm,
  constant: CommercialConstantAdminItem | null,
  saving: boolean,
): void {
  if (form.disabled !== saving) {
    setControlEnabled(form, !saving);
  }
  const editable = !saving && (constant?.canChangeIdentity ?? true);
  setControlEnabled(form.controls.token, editable);
  setControlEnabled(form.controls.valueType, editable);
}

export function changeCommercialConstantValueType(
  form: CommercialConstantEditorForm,
): void {
  form.controls.numericValue.reset(null);
  form.controls.textValue.reset('');
  form.controls.durationUnit.reset('minutes', { emitEvent: false });
  syncCommercialConstantValueValidators(form);
}

export function changeCommercialConstantDurationUnit(
  form: CommercialConstantEditorForm,
  unit: CommercialConstantDurationUnit,
): void {
  const numeric = form.controls.numericValue;
  if (numeric.value !== null) {
    numeric.setValue(unit === 'hours' ? numeric.value / 60 : hoursToMinutes(numeric.value));
  }
}

export function mapCommercialConstantEditorForm(
  form: CommercialConstantEditorForm,
): CommercialConstantSavePayload {
  const value = form.getRawValue();
  const base = {
    token: value.token.trim(),
    label: value.label.trim(),
  };

  if (value.valueType === 'text') {
    return { ...base, valueType: 'text', value: value.textValue.trim() };
  }
  if (value.numericValue === null) {
    throw new TypeError('A commercial constant requires a numeric value.');
  }

  return {
    ...base,
    valueType: value.valueType,
    value: value.valueType === 'duration' && value.durationUnit === 'hours'
      ? hoursToMinutes(value.numericValue)
      : value.numericValue,
  };
}

function syncCommercialConstantValueValidators(form: CommercialConstantEditorForm): void {
  const { valueType, numericValue, textValue, durationUnit } = form.controls;
  const numericValidators: ValidatorFn[] = [];
  const textValidators: ValidatorFn[] = [];
  if (valueType.value === 'integer') {
    numericValidators.push(Validators.required, integerValidator(), Validators.min(0));
  } else if (valueType.value === 'duration') {
    numericValidators.push(Validators.required, () => {
      const value = numericValue.value;
      if (value === null) return null;
      const minutes = durationUnit.value === 'hours' ? hoursToMinutes(value) : value;
      return Number.isInteger(minutes) && minutes > 0 ? null : { canonicalDuration: true };
    });
  } else {
    textValidators.push(...requiredTextValidators, () =>
      COMMERCIAL_NESTED_TOKEN_PATTERN.test(textValue.value) ? { nestedToken: true } : null,
    );
  }

  numericValue.setValidators(numericValidators);
  textValue.setValidators(textValidators);
  numericValue.updateValueAndValidity({ emitEvent: false });
  textValue.updateValueAndValidity({ emitEvent: false });
}

function hoursToMinutes(hours: number): number {
  const minutes = hours * 60;
  // Correct floating-point drift only for hours representing a whole number of minutes.
  const whole = Math.round(minutes);
  return whole / 60 === hours ? whole : minutes;
}

function getInitialDurationUnit(
  constant: CommercialConstantAdminItem | null,
): CommercialConstantDurationUnit {
  return constant?.valueType === 'duration' && constant.draftValue % 60 === 0
    ? 'hours'
    : 'minutes';
}

function getInitialNumericValue(
  constant: CommercialConstantAdminItem | null,
  durationUnit: CommercialConstantDurationUnit,
): number | null {
  if (!constant || constant.valueType === 'text') {
    return null;
  }

  return constant.valueType === 'duration' && durationUnit === 'hours'
    ? constant.draftValue / 60
    : constant.draftValue;
}
