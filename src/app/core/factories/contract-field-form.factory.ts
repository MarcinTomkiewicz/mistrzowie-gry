import { FormArray, FormControl, FormGroup } from '@angular/forms';

import { contractExpressionKind } from '../domain/client-contracts/contract-expression';
import {
  isNumericFieldKind,
  isTextFieldKind,
} from '../domain/client-contracts/contract-scalar';
import type { ContractFieldForm } from '../types/contract-configuration-form';
import type {
  ContractCatalogBinding,
  ContractField,
  ContractFieldKind,
  ContractFieldOption,
  ContractFieldRules,
  ContractNumericRule,
  ContractValue,
} from '../types/contract-template-configuration';
import { isValidDate, parseIsoDate, toIsoDate } from '../utils/date';
import {
  createContractCalculationForm,
  mapContractCalculationForm,
  patchContractCalculationForm,
} from './contract-calculation-form.factory';

const patchOptions = { emitEvent: false, onlySelf: true } as const;

export function createContractFieldForm(
  field: ContractField,
  catalogSource: ContractCatalogBinding['source'] | null,
) {
  const value = fieldFormValue(field);
  return new FormGroup({
    id: control(value.id),
    catalogSource: control(catalogSource),
    label: control(value.label),
    kind: control(value.kind),
    groupId: control(value.groupId),
    defaultValue: control(value.defaultValue),
    formOnly: control(value.formOnly),
    required: control(value.required),
    conditionField: control(value.conditionField),
    conditionValue: control(value.conditionValue),
    optionGroup: control(value.optionGroup),
    optionLabel: control(value.optionLabel),
    options: new FormArray(field.options.map(createContractFieldOptionForm)),
    rules: new FormGroup({
      minLength: control(value.rules.minLength),
      maxLength: control(value.rules.maxLength),
      min: control(value.rules.min),
      max: control(value.rules.max),
      decimalPlaces: control(value.rules.decimalPlaces),
    }),
    calculated: control(value.calculated),
    calculation: createContractCalculationForm(field.rules.calculation),
  });
}

export function patchContractFieldForm(
  form: ContractFieldForm,
  field: ContractField,
  catalogSource: ContractCatalogBinding['source'] | null,
): void {
  if (form.controls.catalogSource.value !== catalogSource) {
    form.controls.catalogSource.setValue(catalogSource, patchOptions);
  }
  const { rules, defaultValue, ...value } = fieldFormValue(field);
  if (
    !Object.is(
      readDefaultValue(form.controls.defaultValue.value),
      field.defaultValue,
    )
  ) {
    form.controls.defaultValue.setValue(defaultValue, patchOptions);
  }
  for (const key of Object.keys(value) as (keyof typeof value)[]) {
    if (!Object.is(form.controls[key].value, value[key])) {
      form.patchValue({ [key]: value[key] }, patchOptions);
    }
  }
  for (const key of Object.keys(rules) as (keyof typeof rules)[]) {
    if (!Object.is(form.controls.rules.controls[key].value, rules[key])) {
      form.controls.rules.patchValue({ [key]: rules[key] }, patchOptions);
    }
  }
  const options = form.controls.options;
  const byValue = new Map(
    options.controls.map((option) => [option.controls.value.value, option]),
  );
  const next = field.options.map((option) => {
    const existing = byValue.get(option.value);
    if (!existing) return createContractFieldOptionForm(option);
    if (existing.controls.label.value !== option.label)
      existing.controls.label.setValue(option.label, patchOptions);
    return existing;
  });
  if (
    next.length !== options.length ||
    next.some((option, i) => options.at(i) !== option)
  ) {
    options.clear({ emitEvent: false });
    options.push(next, { emitEvent: false });
  }
  options.updateValueAndValidity(patchOptions);
  patchContractCalculationForm(
    form.controls.calculation,
    field.rules.calculation,
  );
  form.updateValueAndValidity(patchOptions);
}

// The picker requests a binding change. Only the accepted root catalogBindings are serialized.
export function mapContractFieldForm(form: ContractFieldForm): ContractField {
  const value = form.getRawValue();
  const rules: ContractFieldRules = {};
  const defaultValue = readDefaultValue(value.defaultValue);
  for (const key of Object.keys(value.rules) as (keyof typeof value.rules)[]) {
    const entry = value.rules[key];
    if (entry !== null) rules[key] = entry;
  }
  const calculation = value.calculated
    ? mapContractCalculationForm(
        form.controls.calculation,
        contractExpressionKind(value.kind),
      )
    : undefined;
  if (calculation) rules.calculation = calculation;
  return {
    id: value.id,
    label: value.label,
    kind: value.kind,
    required: value.required,
    options: value.options,
    visibleWhen:
      value.conditionField && value.conditionValue !== null
        ? { fieldId: value.conditionField, equals: value.conditionValue }
        : null,
    rules,
    ...(value.groupId !== undefined ? { groupId: value.groupId } : {}),
    ...(defaultValue !== undefined ? { defaultValue } : {}),
    ...(value.formOnly !== undefined ? { formOnly: value.formOnly } : {}),
    ...(value.optionGroup !== null && value.optionLabel !== null
      ? {
          optionsFrom: {
            groupId: value.optionGroup,
            labelFieldId: value.optionLabel,
          },
        }
      : {}),
  };
}

export function contractFieldKindDisabled(
  field: ContractField,
  kind: ContractFieldKind,
  calculationSource: boolean,
  optionLabelSource: boolean,
): boolean {
  if (kind === field.kind) return false;
  const numeric = isNumericFieldKind(field.kind);
  const calculated = !!field.rules.calculation;
  return (
    optionLabelSource ||
    field.defaultValue !== undefined ||
    (numeric &&
      (calculationSource || calculated) &&
      !isNumericFieldKind(kind)) ||
    (calculated && !numeric)
  );
}

export function contractRulesForKind(
  kind: ContractFieldKind,
): ContractNumericRule[] {
  if (isTextFieldKind(kind)) return ['minLength', 'maxLength'];
  if (kind === 'integer') return ['min', 'max'];
  return kind === 'decimal' ? ['min', 'max', 'decimalPlaces'] : [];
}

export function createContractFieldOptionForm(option: ContractFieldOption) {
  return new FormGroup({
    value: control(option.value),
    label: control(option.label),
  });
}

function control<T>(value: T): FormControl<T> {
  return new FormControl({ value, disabled: false }, { nonNullable: true });
}

function readDefaultValue(
  value: ContractValue | Date,
): ContractField['defaultValue'] {
  return value instanceof Date
    ? isValidDate(value)
      ? toIsoDate(value)
      : undefined
    : (value ?? undefined);
}

function fieldFormValue(field: ContractField) {
  return {
    id: field.id,
    label: field.label,
    kind: field.kind,
    groupId: field.groupId,
    defaultValue:
      field.kind === 'date' && typeof field.defaultValue === 'string'
        ? parseIsoDate(field.defaultValue)
        : (field.defaultValue ?? null),
    formOnly: field.formOnly,
    required: field.required,
    conditionField: field.visibleWhen?.fieldId ?? null,
    conditionValue: field.visibleWhen?.equals ?? null,
    optionGroup: field.optionsFrom?.groupId ?? null,
    optionLabel: field.optionsFrom?.labelFieldId ?? null,
    calculated: !!field.rules.calculation,
    rules: {
      minLength: field.rules.minLength ?? null,
      maxLength: field.rules.maxLength ?? null,
      min: field.rules.min ?? null,
      max: field.rules.max ?? null,
      decimalPlaces: field.rules.decimalPlaces ?? null,
    },
  };
}
