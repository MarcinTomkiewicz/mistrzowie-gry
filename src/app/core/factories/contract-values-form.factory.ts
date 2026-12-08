import { FormArray, FormControl, FormGroup, FormRecord } from '@angular/forms';

import { initialContractFieldValue, resolveContractValues } from '../domain/client-contracts/contract-values';
import type {
  ContractField, ContractGroup, ContractTemplateConfiguration, ContractValue, ResolvedContractScope, ResolvedContractValues,
} from '../types/contract-template-configuration';
import { isValidDate, parseIsoDate, toIsoDate } from '../utils/date';

type ContractFormValue = ContractValue | Date;
export type ContractValueControls = Record<string, FormControl<ContractFormValue>>;
type RowForm = ReturnType<typeof createContractRowForm>;

export function createContractValuesForm(configuration: ContractTemplateConfiguration, rows: (group: ContractGroup) => RowForm[]) {
  const form = new FormGroup({
    global: createScalarForm(configuration.fields.filter(({ groupId }) => groupId === undefined)),
    groups: new FormRecord(Object.fromEntries((configuration.groups ?? []).map((group) => [group.id, new FormArray(rows(group))]))),
  });
  form.addValidators(() => {
    const resolved = resolveContractFormValues(form, configuration);
    applyContractValueErrors(form, resolved);
    return resolved.issues.length ? { contractValues: resolved.issues } : null;
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export function createContractRowForm(id: string, fields: ContractField[]) {
  return new FormGroup({ id: new FormControl(id, { nonNullable: true }), values: createScalarForm(fields) });
}

function createScalarForm(fields: ContractField[]): FormRecord<FormControl<ContractFormValue>> {
  return new FormRecord(Object.fromEntries(fields.filter(({ rules }) => !rules.calculation).map((field) => {
    const value = initialContractFieldValue(field);
    return [field.id, new FormControl<ContractFormValue>(field.kind === 'date' && typeof value === 'string'
      ? parseIsoDate(value) : value, { nonNullable: true })];
  })));
}

function readContractValues(
  form: ReturnType<typeof createContractValuesForm>, fields: readonly ContractField[],
): Readonly<Record<string, unknown>> {
  const { global, groups } = form.getRawValue();
  const dateIds = new Set(fields.filter(({ kind }) => kind === 'date').map(({ id }) => id));
  return {
    ...contractFormScalars(global, dateIds),
    ...Object.fromEntries(Object.entries(groups).map(([id, rows]) => [
      id, rows.map((row) => ({ id: row.id, values: contractFormScalars(row.values, dateIds) })),
    ])),
  };
}

function contractFormScalars(values: Record<string, ContractFormValue>, dateIds: ReadonlySet<string>) {
  return Object.fromEntries(Object.entries(values).map(([id, value]) => [id,
    dateIds.has(id) && isValidDate(value) ? toIsoDate(value) : value,
  ]));
}

export function resolveContractFormValues(
  form: ReturnType<typeof createContractValuesForm>, configuration: ContractTemplateConfiguration,
): ResolvedContractValues {
  return resolveContractValues(configuration, readContractValues(form, configuration.fields));
}

export function syncContractValuesForm(
  form: ReturnType<typeof createContractValuesForm>, configuration: ContractTemplateConfiguration,
): ResolvedContractValues {
  const resolved = resolveContractFormValues(form, configuration);
  syncControls(form.controls.global.controls, resolved);
  for (const [groupId, group] of resolved.groups) {
    if (group.error !== null) continue;
    const forms = form.controls.groups.controls[groupId];
    group.rows.forEach((row, index) => syncControls(forms.at(index).controls.values.controls, row));
  }
  return resolved;
}

function applyContractValueErrors(form: ReturnType<typeof createContractValuesForm>, resolved: ResolvedContractValues): void {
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
      if (control.enabled) control.reset({ value: control.defaultValue, disabled: true }, { emitEvent: false });
      continue;
    }
    if (control.disabled) control.enable({ emitEvent: false });
    if (scope.options.has(id) && scope.values.get(id) === null && control.value !== null) {
      control.markAsTouched();
      control.setValue(null, { emitEvent: false });
    }
  }
}
