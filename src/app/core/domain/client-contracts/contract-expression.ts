import { CONTRACT_CALCULATION_LIMITS, CONTRACT_CONSTANT_SCALE, CONTRACT_NUMERIC_LIMIT } from '../../configs/client-contracts.config.ts';
import {
  CONTRACT_CALCULATION_OPERATORS, type ContractCalculation, type ContractField, type ContractFieldKind, type ContractScope,
  type ContractPlacement, type ContractVisibility,
} from '../../types/contract-template-configuration.ts';
import { isValidIsoDate } from '../../utils/date.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { toScaledConstant } from './contract-decimal.ts';
import { findContractOption, isNumericFieldKind, isTextFieldKind } from './contract-scalar.ts';
export type ContractExpressionKind = 'number' | 'text' | 'date' | 'boolean' | 'select';

const constantLimit = BigInt(CONTRACT_NUMERIC_LIMIT) * CONTRACT_CONSTANT_SCALE;

export function isContractCondition(value: unknown, fields: ContractScope['fields']): value is ContractVisibility {
  return isRecord(value) && exactKeys(value, ['fieldId', 'equals']) && typeof value['fieldId'] === 'string' &&
    matchesVisibilityValue(fields.get(value['fieldId']), value['equals']);
}

export function matchesVisibilityValue(field: ContractField | undefined, value: unknown): boolean {
  return field?.kind === 'checkbox' ? typeof value === 'boolean' : findContractOption(field, value) !== undefined;
}

export function hasContractPlacementCondition(
  placement: ContractPlacement, fields: ContractScope['fields'], regions: ReadonlyMap<string, string>,
): boolean {
  const condition = placement.visibleWhen;
  if (condition === undefined) return true;
  const source = fields.get(condition.fieldId);
  const groupId = placement.regionId === undefined ? placement.row?.groupId : regions.get(placement.regionId);
  return !!source && (source.groupId === undefined || source.groupId === groupId) && isContractCondition(condition, fields);
}

export function contractExpressionKind(kind: ContractFieldKind): ContractExpressionKind {
  if (isNumericFieldKind(kind)) return 'number';
  if (isTextFieldKind(kind)) return 'text';
  return kind === 'checkbox' ? 'boolean' : kind === 'date' ? 'date' : 'select';
}

export function isContractCalculation(
  value: unknown, scope: ContractScope, target: ContractFieldKind, referencesOnly = false,
): value is ContractCalculation {
  let nodes = 0;
  function visit(node: unknown, depth: number, expected?: ContractExpressionKind): boolean {
    if (depth > CONTRACT_CALCULATION_LIMITS.depth || ++nodes > CONTRACT_CALCULATION_LIMITS.nodes || !isRecord(node)) return false;
    const matches = (kind: ContractExpressionKind) => expected === undefined || kind === expected;
    const fieldMatches = (field: ContractField | undefined) => field !== undefined && matches(contractExpressionKind(field.kind));
    const child = (expression: unknown, kind?: ContractExpressionKind) => visit(expression, depth + 1, kind);
    const { fieldId, groupId, selectId } = node;
    const group = typeof groupId === 'string' ? scope.groups.get(groupId) : undefined;
    const select = typeof selectId === 'string' ? scope.fields.get(selectId)?.optionsFrom : undefined;
    switch (node['kind']) {
      case 'field':
        return exactKeys(node, ['kind', 'fieldId']) && typeof fieldId === 'string' && fieldMatches(scope.fields.get(fieldId));
      case 'constant': {
        const scaled = toScaledConstant(node['value']);
        return exactKeys(node, ['kind', 'value']) && matches('number') &&
          (referencesOnly || (scaled !== null && scaled >= -constantLimit && scaled <= constantLimit));
      }
      case 'binary': {
        const { operator, left, right } = node;
        return exactKeys(node, ['kind', 'operator', 'left', 'right']) && matches('number') &&
          CONTRACT_CALCULATION_OPERATORS.some((item) => item === operator) && child(left, 'number') && child(right, 'number') &&
          (referencesOnly || !(operator === '/' && isRecord(right) && right['kind'] === 'constant' && toScaledConstant(right['value']) === 0n));
      }
      case 'literal':
        return exactKeys(node, ['kind', 'value']) && (typeof node['value'] === 'boolean' ? matches('boolean') :
          typeof node['value'] === 'string' && (matches('text') || (matches('date') && (referencesOnly || isValidIsoDate(node['value'])))));
      case 'if':
        return exactKeys(node, ['kind', 'condition', 'then', 'else']) && isContractCondition(node['condition'], scope.fields) &&
          child(node['then'], expected) && child(node['else'], expected);
      case 'count':
        return exactKeys(node, ['kind', 'groupId']) && !!group && matches('number');
      case 'sum':
        return exactKeys(node, ['kind', 'groupId', 'fieldId'], ['where']) && !!group && matches('number') &&
          typeof fieldId === 'string' && isNumericFieldKind(group.get(fieldId)?.kind) &&
          (!Object.hasOwn(node, 'where') || isContractCondition(node['where'], group));
      case 'lookup':
        return exactKeys(node, ['kind', 'selectId', 'fieldId']) && !!select && typeof fieldId === 'string' &&
          fieldMatches(scope.groups.get(select.groupId)?.get(fieldId));
      case 'rowNumber':
        return exactKeys(node, ['kind'], ['selectId']) && matches('number') &&
          (Object.hasOwn(node, 'selectId') ? !!select : scope.groupId !== undefined);
      case 'concat':
        return exactKeys(node, ['kind', 'parts']) && matches('text') && Array.isArray(node['parts']) &&
          node['parts'].length >= CONTRACT_CALCULATION_LIMITS.minConcatParts &&
          node['parts'].length <= CONTRACT_CALCULATION_LIMITS.maxConcatParts && node['parts'].every((part: unknown) => child(part));
      default: return false;
    }
  }
  return target !== 'select' && visit(value, 1, contractExpressionKind(target));
}

export function calculationChildKind(node: ContractCalculation, expected: ContractExpressionKind | undefined): ContractExpressionKind | undefined {
  return node.kind === 'binary' ? 'number' : node.kind === 'if' ? expected : undefined;
}

export function calculationChildren(calculation: ContractCalculation): readonly ContractCalculation[] {
  switch (calculation.kind) {
    case 'binary': return [calculation.left, calculation.right];
    case 'if': return [calculation.then, calculation.else];
    case 'concat': return calculation.parts;
    default: return [];
  }
}
