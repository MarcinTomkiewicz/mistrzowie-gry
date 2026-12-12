import type { AbstractControl } from '@angular/forms';

import { initialContractCondition, selectableContractGroups } from '../../../core/domain/client-contracts/contract-field-scope';
import { calculationReferences } from '../../../core/domain/client-contracts/contract-template-fields';
import { contractExpressionKind, isContractCondition } from '../../../core/domain/client-contracts/contract-expression';
import { findContractOption, isNumericFieldKind, isTextFieldKind } from '../../../core/domain/client-contracts/contract-scalar';
import { initialContractCalculation, prepareContractCalculationEdit } from '../../../core/factories/contract-calculation-form.factory';
import { mapContractPlacementForm, type ContractPlacementForm } from '../../../core/factories/contract-configuration-form.factory';
import { mapContractFieldForm, type ContractFieldForm } from '../../../core/factories/contract-field-form.factory';
import type {
  ContractField, ContractFieldKind, ContractGroup, ContractNumericRule, ContractPlacement, ContractScope,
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
      index, page: placement.page, fieldLabel: field?.label, row: placement.row,
      key: placement.row ? `page-${placement.page}-${placement.row.groupId}-${placement.row.index}` : `page-${placement.page}`,
      optionLabel: option && (option.label.trim() ? option.label : notProvided),
    };
  });
}

export function contractPlacementPages(rows: ReturnType<typeof contractPlacementRows>) {
  type Position = { key: string; groupId: string; index: number; rows: typeof rows };
  type Page = { number: number; general: typeof rows; positions: Map<string, Position>; count: number };
  const pages = new Map<number, Page>();
  for (const entry of rows) {
    let page = pages.get(entry.page);
    if (!page) {
      page = { number: entry.page, general: [], positions: new Map(), count: 0 };
      pages.set(entry.page, page);
    }
    page.count++;
    if (!entry.row) {
      page.general.push(entry);
      continue;
    }
    let position = page.positions.get(entry.key);
    if (!position) {
      position = { key: entry.key, ...entry.row, rows: [] };
      page.positions.set(entry.key, position);
    }
    position.rows.push(entry);
  }
  const hasOptions = (entries: typeof rows) => entries.some(({ optionLabel }) => !!optionLabel);
  return [...pages.values()].sort((a, b) => a.number - b.number).map((page) => ({
    number: page.number,
    count: page.count,
    general: { rows: page.general, hasOptions: hasOptions(page.general) },
    positions: [...page.positions.values()]
      .sort((a, b) => a.groupId.localeCompare(b.groupId) || a.index - b.index)
      .map((position) => ({ ...position, hasOptions: hasOptions(position.rows) })),
  }));
}

export function prepareContractPlacementEdit(
  form: ContractPlacementForm, source: AbstractControl, scope: ContractScope['fields'],
): ContractPlacement | null {
  const { rowIndex, fontSize, minFontSize, option, kind, conditionField, conditionValue } = form.controls;
  const placement = mapContractPlacementForm(form);
  if (source === conditionField && conditionField.value !== null) {
    const field = scope.get(conditionField.value);
    const condition = field && initialContractCondition(field);
    if (!condition) return null;
    placement.visibleWhen = condition;
  }
  const invalid = (source === rowIndex && rowIndex.value === null) ||
    (kind.value === 'text' && (fontSize.value === null || minFontSize.value === null)) ||
    (source === option && option.value === null) ||
    (source === conditionValue && !placement.visibleWhen) ||
    (placement.visibleWhen !== undefined && !isContractCondition(placement.visibleWhen, scope));
  return invalid ? null : placement;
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
      const visibleWhen = condition && initialContractCondition(condition);
      if (!visibleWhen || optionLabelSource) return null;
      field.visibleWhen = visibleWhen;
    }
  } else if (source === controls.conditionValue && !field.visibleWhen) return null;

  const changedRule = Object.entries(controls.rules.controls).find(([, rule]) => rule === source)?.[0];
  if (changedRule && !contractRulesForKind(field.kind).some((rule) => rule === changedRule)) return null;
  if (source === controls.defaultValue && field.defaultValue !== undefined &&
      (field.optionsFrom || field.rules.calculation)) return null;
  if (source === controls.calculated && controls.calculated.value) {
    if (field.kind === 'select' || field.defaultValue !== undefined) return null;
    const calculation = previous.rules.calculation ?? initialContractCalculation(contractExpressionKind(field.kind), scope);
    if (!calculation) return null;
    field.rules.calculation = calculation;
  } else if (controls.calculated.value && previous.rules.calculation) {
    const next = prepareContractCalculationEdit(controls.calculation, source, previous.rules.calculation, scope, field);
    if (!next) return null;
    field.rules.calculation = next;
  }
  return !controls.calculated.value || field.rules.calculation ? field : null;
}
