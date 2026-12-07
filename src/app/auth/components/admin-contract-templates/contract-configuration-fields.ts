import type { AnimationCallbackEvent } from '@angular/core';
import type { AbstractControl } from '@angular/forms';

import { contractLookups, selectableContractGroups } from '../../../core/domain/client-contracts/contract-field-scope';
import { calculationReferences } from '../../../core/domain/client-contracts/contract-template-fields';
import { supportsContractCalculation } from '../../../core/domain/client-contracts/contract-runtime-support';
import { findContractOption, isNumericFieldKind, isTextFieldKind } from '../../../core/domain/client-contracts/contract-scalar';
import { mapContractFieldForm, type ContractFieldForm } from '../../../core/factories/contract-field-form.factory';
import type {
  ContractCalculation, ContractField, ContractFieldKind, ContractGroup, ContractNumericRule, ContractPlacement, ContractScope,
} from '../../../core/types/contract-template-configuration';
import type { CommonValuesTranslations } from '../../../core/types/i18n/common';

export function contractConditionOptions(
  field: ContractField | undefined,
  labels: Pick<CommonValuesTranslations, 'yes' | 'no' | 'notProvided'>,
): { value: string | boolean; label: string }[] {
  if (field?.kind === 'checkbox') return [{ value: true, label: labels.yes }, { value: false, label: labels.no }];
  return field?.kind === 'select'
    ? field.options.map(({ value, label }) => ({ value, label: label.trim() ? label : labels.notProvided })) : [];
}

export type ContractFieldIndex = ReadonlyMap<string, { field: ContractField; label: string; position: number }>;

export function contractDependencyLabels(
  fields: ContractFieldIndex, labels: CommonValuesTranslations,
): Partial<Record<string, string>> {
  return Object.fromEntries(Array.from(fields, ([id, { field: { visibleWhen, rules, optionsFrom } }]) => {
    const dependencies = [...calculationReferences(rules.calculation)].map((fieldId) => fields.get(fieldId)?.label);
    if (optionsFrom) dependencies.push(fields.get(optionsFrom.labelFieldId)?.label);
    if (visibleWhen) {
      const source = fields.get(visibleWhen.fieldId);
      const option = findContractOption(source?.field, visibleWhen.equals);
      const value = source?.field.kind === 'checkbox' && typeof visibleWhen.equals === 'boolean'
        ? (visibleWhen.equals ? labels.yes : labels.no)
        : option && (option.label.trim() ? option.label : labels.notProvided);
      if (value !== undefined) dependencies.unshift(`${source?.label} = ${value}`);
    }
    return [id, dependencies.length ? dependencies.join(' · ') : undefined];
  }));
}

export function contractPlacementRows(
  placements: readonly ContractPlacement[], fields: ContractFieldIndex, notProvided: string,
) {
  return placements.map((placement, index) => {
    const field = fields.get(placement.fieldId);
    const option = placement.kind === 'checkbox' && placement.optionValue !== null
      ? findContractOption(field?.field, placement.optionValue) : undefined;
    return {
      index, page: placement.page, fieldLabel: field?.label, rowIndex: placement.row?.index,
      optionLabel: option && (option.label.trim() ? option.label : notProvided),
    };
  });
}

export function editedContractFormRow<T extends AbstractControl>(form: AbstractControl & { controls: readonly T[] }, source: AbstractControl): T | undefined {
  let control = source;
  while (control.parent && !Object.is(control.parent, form)) control = control.parent;
  return form.controls.find((row) => Object.is(row, control));
}

export function contractFieldKindDisabled(
  field: ContractField, kind: ContractFieldKind, calculationSource: boolean, optionLabelSource: boolean,
): boolean {
  if (kind === field.kind) return false;
  const numeric = isNumericFieldKind(field.kind);
  const calculated = !!field.rules.calculation;
  return optionLabelSource || field.defaultValue !== undefined ||
    (numeric && (calculationSource || calculated) && !isNumericFieldKind(kind)) || (calculated && !numeric);
}

export function contractRulesForKind(kind: ContractFieldKind): ContractNumericRule[] {
  if (isTextFieldKind(kind)) return ['minLength', 'maxLength'];
  if (kind === 'integer') return ['min', 'max'];
  return kind === 'decimal' ? ['min', 'max', 'decimalPlaces'] : [];
}

export function prepareContractFieldEdit(
  form: ContractFieldForm, source: AbstractControl, previous: ContractField, scope: ContractScope, groups: readonly ContractGroup[],
  calculationSource: boolean, optionLabelSource: boolean,
): ContractField | null {
  const { controls } = form;
  const field = mapContractFieldForm(form);
  if (source === controls.kind) {
    if (previous.kind === field.kind) return previous;
    if (contractFieldKindDisabled(previous, field.kind, calculationSource, optionLabelSource)) return null;
    const calculation = previous.rules.calculation;
    delete field.optionsFrom;
    field.options = [];
    field.rules = { ...(field.kind === 'decimal' ? { decimalPlaces: 2 } : {}), ...(calculation ? { calculation } : {}) };
    return field;
  }
  if (source === controls.optionGroup) {
    if (field.kind !== 'select' || field.options.length || field.defaultValue !== undefined) return null;
    if (controls.optionGroup.value === null) delete field.optionsFrom;
    else {
      const group = selectableContractGroups(groups, scope).find(({ id }) => id === controls.optionGroup.value);
      if (!group) return null;
      field.optionsFrom = { groupId: group.id, labelFieldId: group.labels[0].id };
    }
  } else if (source === controls.optionLabel && !field.optionsFrom) return null;

  if (source === controls.conditionField) {
    const id = controls.conditionField.value;
    if (id === null) field.visibleWhen = null;
    else {
      const condition = scope.fields.get(id);
      const equals = condition?.kind === 'checkbox' ? true : condition?.options[0]?.value;
      if (equals === undefined || optionLabelSource) return null;
      field.visibleWhen = { fieldId: id, equals };
    }
  } else if (source === controls.conditionValue && !field.visibleWhen) return null;

  const changedRule = Object.entries(controls.rules.controls).find(([, rule]) => rule === source)?.[0];
  if (changedRule && !contractRulesForKind(field.kind).some((rule) => rule === changedRule)) return null;
  if (source === controls.calculated && (field.kind === 'select' || field.defaultValue !== undefined ||
      !supportsContractCalculation(previous.rules.calculation))) return null;
  if (source === controls.calculated && controls.calculated.value && !previous.rules.calculation) {
    const calculation = isNumericFieldKind(field.kind) ? { kind: 'constant', value: '0' } as const :
      contractLookups(scope, field.kind)[0]?.node;
    if (!calculation || field.defaultValue !== undefined) return null;
    field.rules.calculation = calculation;
  }
  const changedKind = Object.entries(controls.calculation.controls).find(([, node]) => node.controls.kind === source);
  if (changedKind && previous.rules.calculation) {
    const [path, node] = changedKind;
    const calculation = changeCalculationKind(previous.rules.calculation, path, node.controls.kind.value, scope, field);
    if (!calculation) return null;
    field.rules.calculation = calculation;
  }
  return !controls.calculated.value || field.rules.calculation ? field : null;
}

function changeCalculationKind(
  current: ContractCalculation, path: string, kind: ContractCalculation['kind'], scope: ContractScope, field: ContractField,
): ContractCalculation | undefined {
  if (path.length) {
    if (current.kind !== 'binary') return undefined;
    const side = path[0] === 'l' ? 'left' : 'right';
    const branch = changeCalculationKind(current[side], path.slice(1), kind, scope, field);
    return branch && { ...current, [side]: branch };
  }
  if (current.kind === kind) return current;
  switch (kind) {
    case 'field': {
      const source = Array.from(scope.fields.values()).find(({ kind }) => isNumericFieldKind(kind));
      return source && { kind, fieldId: source.id };
    }
    case 'constant': return { kind, value: '0' };
    case 'binary': return { kind, operator: '+', left: current, right: { kind: 'constant', value: '0' } };
    case 'lookup': return contractLookups(scope, field.kind)[0]?.node;
    case 'rowNumber': {
      if (scope.groupId) return { kind };
      const role = Array.from(scope.fields.values()).find(({ optionsFrom }) => !!optionsFrom);
      return role && { kind, selectId: role.id };
    }
    default: return undefined;
  }
}

export function collapseContractProperties({ target, animationComplete }: AnimationCallbackEvent): void {
  target.setAttribute('inert', '');
  target.removeAttribute('id');
  target.classList.add('animate-grid-leave');
  void Promise.allSettled(target.getAnimations().map((animation) => animation.finished)).then(() => animationComplete());
}
