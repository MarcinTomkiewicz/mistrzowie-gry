import { FormArray, FormControl, FormGroup, FormRecord } from '@angular/forms';

import { contractValuesError, initialContractFieldValue, isStoredScalar, matchesContractValues, resolveContractValues } from '../domain/client-contracts/contract-values';
import type {
  ContractField, ContractRow, ContractScalars, ContractTemplateConfiguration, ContractValue, ContractValues, ResolvedContractScope, ResolvedContractValues,
} from '../types/contract-template-configuration';
import { isValidDate, parseIsoDate, toIsoDate } from '../utils/date';

type ContractFormValue = ContractValue | Date;
export type ContractValueControls = Record<string, FormControl<ContractFormValue>>;
type ValuesForm = ReturnType<typeof createContractValuesForm>;

export function createContractValuesForm(
  configuration: ContractTemplateConfiguration, contractNumber: string, initial?: ContractValues,
) {
  const { fields, contractNumberFieldId } = configuration;
  const global = fields.filter((field) => field.groupId === undefined && field.id !== contractNumberFieldId);
  const form = new FormGroup({
    global: createScalarForm(global, initial),
    groups: new FormRecord(Object.fromEntries((configuration.groups ?? []).map((group) => {
      const members = fields.filter((field) => field.groupId === group.id);
      const saved = initial?.[group.id];
      const rows = isContractRows(saved)
        ? saved.map((row) => createContractRowForm(row.id, members, row.values))
        : Array.from({ length: group.minRows }, () => createContractRowForm(crypto.randomUUID(), members));
      return [group.id, new FormArray(rows)];
    }))),
  });
  form.addValidators(() => {
    const values = readContractValues(form, fields);
    const resolved = resolveContractValues(configuration, values, contractNumber);
    applyContractValueErrors(form, resolved);
    if (resolved.issues.length) return { contractValues: resolved.issues };
    const stored = readContractValues(form, fields, resolved);
    const error = contractValuesError(stored) ?? (matchesContractValues(stored, configuration) ? null : 'invalidContractValues');
    return error ? { [error]: true } : null;
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export function createContractRowForm(id: string, fields: ContractField[], initial?: ContractScalars) {
  return new FormGroup({ id: new FormControl(id, { nonNullable: true }), values: createScalarForm(fields, initial) });
}

function isContractRows(value: ContractValues[string] | undefined): value is readonly ContractRow[] {
  return Array.isArray(value);
}

function createScalarForm(fields: ContractField[], initial?: ContractValues): FormRecord<FormControl<ContractFormValue>> {
  return new FormRecord(Object.fromEntries(fields.filter(({ rules }) => !rules.calculation).map((field) => {
    const value = initial ? initial[field.id] : initialContractFieldValue(field);
    if (isContractRows(value)) throw new Error('Expected a scalar contract field.');
    return [field.id, new FormControl<ContractFormValue>(field.kind === 'date' && typeof value === 'string'
      ? parseIsoDate(value) : value, { nonNullable: true })];
  })));
}

export function readContractValues(
  form: ValuesForm, fields: readonly ContractField[], resolved?: ResolvedContractValues,
): ContractValues {
  const { global, groups } = form.getRawValue();
  const byId = new Map(fields.map((field) => [field.id, field]));

  function scalars(values: Record<string, ContractFormValue>, scope?: ResolvedContractScope): ContractScalars {
    return Object.fromEntries(Object.entries(values).map(([id, input]) => {
      const field = byId.get(id);
      if (!field) throw new Error('Unknown contract field.');
      const value = input instanceof Date ? (field.kind === 'date' && isValidDate(input) ? toIsoDate(input) : null) : input;
      // Invalid hidden values become null only in the payload. Keep the control intact.
      return [id, scope && !scope.visible.includes(field) && !isStoredScalar(field, value) ? null : value];
    }));
  }

  return {
    ...scalars(global, resolved),
    ...Object.fromEntries(Object.entries(groups).map(([id, rows]) => {
      const group = resolved?.groups.get(id);
      return [id, rows.map((row, index) => ({
        id: row.id, values: scalars(row.values, group?.error === null ? group.rows[index] : undefined),
      }))];
    })),
  };
}

export function syncContractValuesForm(
  form: ValuesForm, configuration: ContractTemplateConfiguration, contractNumber: string,
): ResolvedContractValues {
  const resolved = resolveContractValues(configuration, readContractValues(form, configuration.fields), contractNumber);
  syncControls(form.controls.global.controls, resolved);
  for (const [groupId, group] of resolved.groups) {
    if (group.error !== null) continue;
    const forms = form.controls.groups.controls[groupId];
    group.rows.forEach((row, index) => syncControls(forms.at(index).controls.values.controls, row));
  }
  return resolved;
}

function applyContractValueErrors(form: ValuesForm, resolved: ResolvedContractValues): void {
  applyFieldErrors(form.controls.global.controls, resolved);
  for (const [groupId, group] of resolved.groups) {
    const rows = form.controls.groups.controls[groupId];
    if (group.error === null) {
      group.rows.forEach((row, index) => applyFieldErrors(rows.at(index).controls.values.controls, row));
    }
    rows.setErrors(group.error === null ? null : { [group.error]: true }, { emitEvent: false });
  }
}

function applyFieldErrors(controls: ContractValueControls, scope: ResolvedContractScope): void {
  for (const [id, control] of Object.entries(controls)) {
    const error = control.enabled ? scope.errors.get(id) : undefined;
    control.setErrors(error ? { [error]: true } : null, { emitEvent: false });
  }
}

function syncControls(controls: ContractValueControls, scope: ResolvedContractScope): void {
  const visible = new Set(scope.visible.map(({ id }) => id));
  for (const [id, control] of Object.entries(controls)) {
    if (!visible.has(id)) {
      if (control.enabled) control.disable({ emitEvent: false });
      continue;
    }
    if (control.disabled) control.enable({ emitEvent: false });
    if (scope.options.has(id) && scope.values.get(id) === null && control.value !== null) {
      control.markAsTouched();
      control.setValue(null, { emitEvent: false });
    }
  }
}
