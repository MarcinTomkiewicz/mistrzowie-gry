import { CONTRACT_CALCULATION_LIMITS, CONTRACT_CONSTANT_SCALE, CONTRACT_NUMERIC_LIMIT, CONTRACT_TEXT_LIMIT } from '../../configs/client-contracts.config.ts';
import {
  CONTRACT_CALCULATION_OPERATORS, type ContractCalculation, type ContractField, type ContractFieldKind, type ContractScope,
  type ContractPlacement, type ContractVisibility,
} from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { toScaledConstant } from './contract-decimal.ts';
import { findContractOption, isNumericFieldKind } from './contract-scalar.ts';

type ContractExpressionResult = 'number' | 'text' | 'multiline' | 'email' | 'date' | 'time' | 'boolean' | 'select';
export type ContractExpressionKind = ContractExpressionResult | 'printable';

const constantLimit = BigInt(CONTRACT_NUMERIC_LIMIT) * CONTRACT_CONSTANT_SCALE;

export function isContractCondition(value: unknown, fields: ContractScope['fields']): value is ContractVisibility {
  return isRecord(value) && exactKeys(value, ['fieldId', 'equals']) && typeof value['fieldId'] === 'string' &&
    matchesVisibilityValue(fields.get(value['fieldId']), value['equals']);
}

export function matchesVisibilityValue(field: ContractField | undefined, value: unknown): boolean {
  return field?.kind === 'checkbox' ? typeof value === 'boolean' : findContractOption(field, value) !== undefined;
}

export function hasContractPlacementCondition(
  placement: ContractPlacement, fields: ContractScope['fields'],
): boolean {
  const condition = placement.visibleWhen;
  if (condition === undefined) return true;
  const source = fields.get(condition.fieldId);
  return !!source && (source.groupId === undefined || source.groupId === placement.row?.groupId) && isContractCondition(condition, fields);
}

export function contractExpressionKind(kind: ContractFieldKind): ContractExpressionResult {
  switch (kind) {
    case 'integer':
    case 'decimal': return 'number';
    case 'checkbox': return 'boolean';
    default: return kind;
  }
}

export function matchesContractExpressionKind(actual: ContractExpressionResult, expected: ContractExpressionKind): boolean {
  return actual === expected || (expected === 'printable' && actual !== 'boolean') ||
    (expected === 'multiline' && actual === 'text');
}

export function contractCalculationOperators(expected: ContractExpressionKind) {
  return CONTRACT_CALCULATION_OPERATORS.filter((operator) =>
    matchesContractExpressionKind(operator === '>=' ? 'boolean' : 'number', expected));
}

function literalKind(value: unknown): ContractExpressionResult | undefined {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value !== 'string' || [...value].length > CONTRACT_TEXT_LIMIT ||
      /\p{Cc}/u.test(value.replaceAll('\n', ''))) return undefined;
  return value.includes('\n') ? 'multiline' : 'text';
}

export function contractSumFilterFields(scope: ContractScope, groupId: string): ContractScope['fields'] {
  const sources = new Map([...scope.fields].filter(([, field]) => field.groupId === undefined));
  for (const [id, field] of scope.groups.get(groupId) ?? []) sources.set(id, field);
  return sources;
}

export function isContractCalculation(
  value: unknown, scope: ContractScope, target: ContractFieldKind, referencesOnly = false,
): value is ContractCalculation {
  return target !== 'select' && isContractExpression(value, scope, contractExpressionKind(target), referencesOnly);
}

export function isContractExpression(
  value: unknown, scope: ContractScope, expected: ContractExpressionKind, referencesOnly = false,
): value is ContractCalculation {
  let nodes = 0;
  function visit(node: unknown, depth: number, expected: ContractExpressionKind): boolean {
    if (depth > CONTRACT_CALCULATION_LIMITS.depth || ++nodes > CONTRACT_CALCULATION_LIMITS.nodes || !isRecord(node)) return false;
    const matches = (kind: ContractExpressionResult) => matchesContractExpressionKind(kind, expected);
    const fieldMatches = (field: ContractField | undefined) => field !== undefined && matches(contractExpressionKind(field.kind));
    const child = (expression: unknown, kind: ContractExpressionKind) => visit(expression, depth + 1, kind);
    const { fieldId, groupId, selectId } = node;
    const group = typeof groupId === 'string' ? scope.groups.get(groupId) : undefined;
    const select = typeof selectId === 'string' ? scope.fields.get(selectId)?.optionsFrom : undefined;
    switch (node['kind']) {
      case 'field':
        return exactKeys(node, ['kind', 'fieldId']) && typeof fieldId === 'string' && fieldMatches(scope.fields.get(fieldId));
      case 'constant': {
        const scaled = toScaledConstant(node['value']);
        return exactKeys(node, ['kind', 'value']) && typeof node['value'] === 'string' && matches('number') &&
          (referencesOnly || (scaled !== null && scaled >= -constantLimit && scaled <= constantLimit));
      }
      case 'binary': {
        const { operator, left, right } = node;
        return exactKeys(node, ['kind', 'operator', 'left', 'right']) &&
          contractCalculationOperators(expected).some((item) => item === operator) &&
          child(left, 'number') && child(right, 'number') &&
          (referencesOnly || !(operator === '/' && isRecord(right) && right['kind'] === 'constant' && toScaledConstant(right['value']) === 0n));
      }
      case 'literal': {
        const kind = literalKind(node['value']);
        return exactKeys(node, ['kind', 'value']) && kind !== undefined && matches(kind);
      }
      case 'if':
        return exactKeys(node, ['kind', 'condition', 'then', 'else']) && isContractCondition(node['condition'], scope.fields) &&
          child(node['then'], expected) && child(node['else'], expected);
      case 'count':
        return exactKeys(node, ['kind', 'groupId']) && !!group && matches('number');
      case 'sum':
        return exactKeys(node, ['kind', 'groupId', 'fieldId'], ['where']) && !!group && matches('number') &&
          typeof groupId === 'string' && typeof fieldId === 'string' && isNumericFieldKind(group.get(fieldId)?.kind) &&
          (!Object.hasOwn(node, 'where') || isContractCondition(node['where'], contractSumFilterFields(scope, groupId)));
      case 'lookup':
        return exactKeys(node, ['kind', 'selectId', 'fieldId']) && !!select && typeof fieldId === 'string' &&
          fieldMatches(scope.groups.get(select.groupId)?.get(fieldId));
      case 'rowNumber':
        return exactKeys(node, ['kind'], ['selectId']) && matches('number') &&
          (Object.hasOwn(node, 'selectId') ? !!select : scope.groupId !== undefined);
      case 'concat':
        return exactKeys(node, ['kind', 'parts']) && matches('text') && Array.isArray(node['parts']) &&
          node['parts'].length >= CONTRACT_CALCULATION_LIMITS.minConcatParts &&
          node['parts'].length <= CONTRACT_CALCULATION_LIMITS.maxConcatParts && node['parts'].every((part: unknown) => child(part, 'printable'));
      default: return false;
    }
  }
  return visit(value, 1, expected);
}

export function calculationChildKind(kind: ContractCalculation['kind'], expected: ContractExpressionKind): ContractExpressionKind {
  return kind === 'binary' ? 'number' : kind === 'concat' ? 'printable' : expected;
}

export function calculationChildren(calculation: ContractCalculation): readonly ContractCalculation[] {
  switch (calculation.kind) {
    case 'binary': return [calculation.left, calculation.right];
    case 'if': return [calculation.then, calculation.else];
    case 'concat': return calculation.parts;
    default: return [];
  }
}
