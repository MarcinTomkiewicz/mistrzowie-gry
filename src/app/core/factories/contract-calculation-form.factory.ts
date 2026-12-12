import { type AbstractControl, FormControl, FormGroup, FormRecord } from '@angular/forms';

import { CONTRACT_CALCULATION_LIMITS } from '../configs/client-contracts.config';
import { integerBetween } from '../domain/client-contracts/contract-shape';
import {
  calculationChildKind, calculationChildren, contractCalculationOperators, contractExpressionKind, contractSumFilterFields,
  isContractExpression, matchesContractExpressionKind, type ContractExpressionKind,
} from '../domain/client-contracts/contract-expression';
import { contractConditionFields, contractLookups, contractSums, initialContractCondition } from '../domain/client-contracts/contract-field-scope';
import type { ContractCalculation, ContractField, ContractScope, ContractVisibility } from '../types/contract-template-configuration';

type CalculationNodeForm = ReturnType<typeof createNodeForm>;
type CalculationEntry = { node: ContractCalculation; path: string; expected: ContractExpressionKind };
export type ContractCalculationForm = FormRecord<CalculationNodeForm>;

const emptyText = { kind: 'literal', value: '' } as const;
const zero = { kind: 'constant', value: '0' } as const;
const { minConcatParts, maxConcatParts } = CONTRACT_CALCULATION_LIMITS;
const patchOptions = { emitEvent: false, onlySelf: true } as const;

export function createContractCalculationForm(calculation?: ContractCalculation): ContractCalculationForm {
  const form = new FormRecord<CalculationNodeForm>({});
  patchContractCalculationForm(form, calculation);
  return form;
}

export function patchContractCalculationForm(form: ContractCalculationForm, calculation?: ContractCalculation): void {
  const nodes = new Map(calculation ? calculationEntries(calculation).map(({ path, node }) => [path, node] as const) : []);
  for (const key of Object.keys(form.controls)) {
    if (!nodes.has(key)) form.removeControl(key, { emitEvent: false });
  }
  for (const [key, node] of nodes) {
    const control = form.controls[key];
    if (!control) form.addControl(key, createNodeForm(node), { emitEvent: false });
    else {
      const current = control.getRawValue();
      const value = nodeFormValue(node);
      for (const name of Object.keys(value) as (keyof typeof value)[]) {
        if (current[name] !== value[name]) control.patchValue({ [name]: value[name] }, patchOptions);
      }
    }
  }
  form.updateValueAndValidity(patchOptions);
}

export function mapContractCalculationForm(
  form: ContractCalculationForm, expected: ContractExpressionKind, path = '',
): ContractCalculation | undefined {
  const control = form.controls[path];
  if (!control) return undefined;
  const { kind, value, conditionField, conditionValue, partCount } = control.getRawValue();
  const condition = conditionField && conditionValue !== null ? { fieldId: conditionField, equals: conditionValue } : undefined;
  const child = (index: number) => mapContractCalculationForm(form, calculationChildKind(kind, expected), calculationChildPath(path, index));
  switch (kind) {
    case 'literal': return { kind, value };
    case 'field': return typeof value === 'string' ? { kind, fieldId: value } : undefined;
    case 'constant': return typeof value === 'string' ? { kind, value } : undefined;
    case 'rowNumber': return typeof value === 'string' ? value ? { kind, selectId: value } : { kind } : undefined;
    case 'count': return typeof value === 'string' ? { kind, groupId: value } : undefined;
    case 'lookup':
    case 'sum': {
      if (typeof value !== 'string') return undefined;
      const [sourceId, fieldId] = value.split('/');
      if (!sourceId || !fieldId) return undefined;
      return kind === 'lookup' ? { kind, selectId: sourceId, fieldId } :
        { kind, groupId: sourceId, fieldId, ...(condition ? { where: condition } : {}) };
    }
    case 'binary': {
      const left = child(0);
      const right = child(1);
      const operator = contractCalculationOperators(expected).find((item) => item === value);
      return left && right && operator ? { kind, operator, left, right } : undefined;
    }
    case 'if': {
      const then = child(0);
      const otherwise = child(1);
      return condition && then && otherwise ? { kind, condition, then, else: otherwise } : undefined;
    }
    case 'concat': {
      if (!integerBetween(partCount, minConcatParts, maxConcatParts)) return undefined;
      const parts = Array.from({ length: partCount }, (_, index) => child(index));
      return parts.every((part) => part !== undefined) ? { kind, parts } : undefined;
    }
  }
}

export function prepareContractCalculationEdit(
  form: ContractCalculationForm, source: AbstractControl, previous: ContractCalculation, scope: ContractScope, field: ContractField,
): ContractCalculation | undefined {
  const resultKind = contractExpressionKind(field.kind);
  const entry = calculationEntries(previous, resultKind).find(({ path }) =>
    Object.values(form.controls[path].controls).some(control => control === source));
  if (!entry) return mapContractCalculationForm(form, resultKind);
  const { node, path, expected } = entry;
  const controls = form.controls[path].controls;
  let next: ContractCalculation | undefined;
  if (source === controls.kind && controls.kind.value !== node.kind) {
    next = initialCalculationNode(controls.kind.value, scope, expected, node);
  } else if (node.kind === 'concat' && source === controls.partCount) {
    const count = controls.partCount.value;
    if (integerBetween(count, minConcatParts, maxConcatParts)) {
      next = { ...node, parts: Array.from({ length: count }, (_, index) => node.parts[index] ?? emptyText) };
    }
  } else if ((node.kind === 'if' || node.kind === 'sum') && source === controls.conditionField) {
    const fieldId = controls.conditionField.value;
    if (node.kind === 'sum' && fieldId === null) next = { kind: 'sum', groupId: node.groupId, fieldId: node.fieldId };
    else if (fieldId !== null) {
      const sourceField = (node.kind === 'if' ? scope.fields : contractSumFilterFields(scope, node.groupId)).get(fieldId);
      const condition = sourceField && initialContractCondition(sourceField);
      if (condition) next = node.kind === 'if' ? { ...node, condition } : { ...node, where: condition };
    }
  } else if (node.kind === 'sum' && source === controls.value) {
    const sum = contractSums(scope).find(({ node }) => contractCalculationSourceKey(node) === controls.value.value)?.node;
    if (sum) next = sum.groupId === node.groupId ? { ...node, fieldId: sum.fieldId } : sum;
  } else {
    if (source === controls.conditionValue && controls.conditionValue.value === null) return undefined;
    return mapContractCalculationForm(form, resultKind);
  }
  return next ? replaceCalculationNode(previous, path, next) : undefined;
}

export function initialContractCalculation(expected: ContractExpressionKind, scope: ContractScope): ContractCalculation | undefined {
  if (expected === 'number') return zero;
  if (expected === 'boolean') return { kind: 'literal', value: false };
  if (matchesContractExpressionKind('text', expected)) return emptyText;
  return initialCalculationNode('field', scope, expected) ?? initialCalculationNode('lookup', scope, expected);
}

export function initialCalculationNode(
  kind: ContractCalculation['kind'], scope: ContractScope, expected: ContractExpressionKind, current?: ContractCalculation,
): ContractCalculation | undefined {
  const numeric = matchesContractExpressionKind('number', expected);
  switch (kind) {
    case 'field': {
      const source = [...scope.fields.values()].find(field => matchesContractExpressionKind(contractExpressionKind(field.kind), expected));
      return source && { kind, fieldId: source.id };
    }
    case 'constant': return numeric ? zero : undefined;
    case 'literal':
      return expected === 'boolean' ? { kind, value: false } : matchesContractExpressionKind('text', expected) ? emptyText : undefined;
    case 'binary': {
      const [operator] = contractCalculationOperators(expected);
      if (!operator) return undefined;
      const left = isContractExpression(current, scope, 'number') ? current : zero;
      return { kind, operator, left, right: zero };
    }
    case 'if': {
      const source = contractConditionFields(scope.fields)[0];
      const condition = source && initialContractCondition(source);
      const then = isContractExpression(current, scope, expected) ? current : initialContractCalculation(expected, scope);
      const otherwise = initialContractCalculation(expected, scope) ?? then;
      return condition && then && otherwise ? { kind, condition, then, else: otherwise } : undefined;
    }
    case 'count': {
      const groupId = scope.groups.keys().next().value;
      return numeric && groupId !== undefined ? { kind, groupId } : undefined;
    }
    case 'sum': return numeric ? contractSums(scope)[0]?.node : undefined;
    case 'lookup': return contractLookups(scope, expected)[0]?.node;
    case 'rowNumber': {
      if (!numeric) return undefined;
      if (scope.groupId) return { kind };
      const role = [...scope.fields.values()].find(({ optionsFrom }) => !!optionsFrom);
      return role && { kind, selectId: role.id };
    }
    case 'concat': {
      if (!matchesContractExpressionKind('text', expected)) return undefined;
      const first = isContractExpression(current, scope, 'printable') ? current : emptyText;
      return { kind, parts: [first, emptyText] };
    }
  }
}

export function calculationChildPath(path: string, index: number): string {
  return path + '/' + index;
}

export function calculationEntries(
  node: ContractCalculation, expected: ContractExpressionKind = 'printable', path = '',
): CalculationEntry[] {
  return [{ node, path, expected }, ...calculationChildren(node).flatMap((child, index) =>
    calculationEntries(child, calculationChildKind(node.kind, expected), calculationChildPath(path, index)))];
}

function replaceCalculationNode(root: ContractCalculation, path: string, next: ContractCalculation): ContractCalculation {
  if (!path) return next;
  const [, index, ...remaining] = path.split('/');
  const childPath = remaining.length ? '/' + remaining.join('/') : '';
  const replace = (child: ContractCalculation) => replaceCalculationNode(child, childPath, next);
  if (root.kind === 'binary') return index === '0' ? { ...root, left: replace(root.left) } : { ...root, right: replace(root.right) };
  if (root.kind === 'if') return index === '0' ? { ...root, then: replace(root.then) } : { ...root, else: replace(root.else) };
  if (root.kind === 'concat') return { ...root, parts: root.parts.map((part, i) => String(i) === index ? replace(part) : part) };
  return root;
}

function createNodeForm(node: ContractCalculation) {
  const value = nodeFormValue(node);
  return new FormGroup({
    kind: new FormControl(value.kind, { nonNullable: true }),
    value: new FormControl(value.value, { nonNullable: true }),
    conditionField: new FormControl(value.conditionField),
    conditionValue: new FormControl<ContractVisibility['equals'] | null>(value.conditionValue),
    partCount: new FormControl<number | null>(value.partCount),
  });
}

function nodeFormValue(node: ContractCalculation) {
  const condition = node.kind === 'if' ? node.condition : node.kind === 'sum' ? node.where : undefined;
  return {
    kind: node.kind, value: nodeValue(node), conditionField: condition?.fieldId ?? null,
    conditionValue: condition?.equals ?? null, partCount: node.kind === 'concat' ? node.parts.length : null,
  };
}

export function contractCalculationSourceKey(node: Extract<ContractCalculation, { kind: 'lookup' | 'sum' }>): string {
  return (node.kind === 'lookup' ? node.selectId : node.groupId) + '/' + node.fieldId;
}

function nodeValue(node: ContractCalculation): string | boolean {
  switch (node.kind) {
    case 'literal':
    case 'constant': return node.value;
    case 'field': return node.fieldId;
    case 'binary': return node.operator;
    case 'lookup':
    case 'sum': return contractCalculationSourceKey(node);
    case 'count': return node.groupId;
    case 'rowNumber': return node.selectId ?? '';
    default: return '';
  }
}
