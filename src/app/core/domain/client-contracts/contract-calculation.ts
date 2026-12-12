import { CONTRACT_CONSTANT_SCALE, CONTRACT_NUMERIC_LIMIT, MAX_CONTRACT_DECIMAL_PLACES } from '../../configs/client-contracts.config.ts';
import type {
  ContractCalculation, ContractCalculationError, ContractField, ContractFieldOption, ContractFieldRules, ContractValue,
  ResolvedContractGroup, ResolvedContractRow,
} from '../../types/contract-template-configuration.ts';
import { formatNumber } from '../../utils/number-format.ts';
import { formatContractValue } from './contract-value-format.ts';
import { toScaledBigInt, toScaledConstant, toScaledFieldValue } from './contract-decimal.ts';

type Fraction = { numerator: bigint; denominator: bigint; formatted?: () => string | null };
type Scalar = { value: Exclude<ContractValue, null>; formatted?: () => string | null };
type Failure = { error: ContractCalculationError };
type Evaluation = Fraction | Scalar | Failure | null;
type Reference = { field?: ContractField; value: ContractValue; options?: ContractFieldOption[]; invalid?: boolean };
type CalculationContext = {
  read: (node: Extract<ContractCalculation, { kind: 'field' | 'lookup' | 'rowNumber' }>) => Reference;
  field: (id: string, row?: ResolvedContractRow) => Reference;
  groups: ReadonlyMap<string, ResolvedContractGroup>;
};
type CalculationResult = { value: ContractValue; error?: ContractCalculationError };

export function evaluateContractCalculation(
  field: ContractField, expression: ContractCalculation, context: CalculationContext,
): CalculationResult {
  const result = evaluate(expression, context);
  if (result === null) return { value: null };
  if ('error' in result) return { value: null, error: result.error };
  if ('value' in result) return { value: result.value };
  return roundField(result, field.rules);
}

function evaluate(calculation: ContractCalculation, context: CalculationContext): Evaluation {
  switch (calculation.kind) {
    case 'field':
    case 'lookup':
    case 'rowNumber': return evaluateReference(context.read(calculation));
    case 'constant': {
      const numerator = toScaledConstant(calculation.value);
      return numerator === null ? { error: 'calculation-invalid-source' } : { numerator, denominator: CONTRACT_CONSTANT_SCALE };
    }
    case 'literal': return { value: calculation.value };
    case 'if': {
      const condition = context.field(calculation.condition.fieldId);
      if (condition.invalid) return { error: 'calculation-invalid-source' };
      if (condition.value === null) return null;
      return evaluate(condition.value === calculation.condition.equals ? calculation.then : calculation.else, context);
    }
    case 'count': {
      const group = context.groups.get(calculation.groupId);
      if (group?.error !== null) return { error: 'calculation-invalid-source' };
      return { numerator: BigInt(group.rows.filter(({ complete }) => complete).length), denominator: 1n };
    }
    case 'sum': return sum(calculation, context);
    case 'concat': return concatenate(calculation.parts, context);
    case 'binary': return binary(calculation, context);
  }
}

function evaluateReference({ field, value, options, invalid }: Reference): Evaluation {
  if (invalid) return { error: 'calculation-invalid-source' };
  if (value === null) return null;
  const formatted = () => typeof value === 'boolean' || !field ? String(value) : formatContractValue(field, value, options);
  if (typeof value !== 'number') return { value, formatted };
  const numerator = toScaledFieldValue(value, field?.rules ?? {});
  return numerator === null ? { error: 'calculation-invalid-source' } :
    { numerator, denominator: 10n ** BigInt(field?.rules.decimalPlaces ?? 0), formatted };
}

function sum(calculation: Extract<ContractCalculation, { kind: 'sum' }>, context: CalculationContext): Evaluation {
  const group = context.groups.get(calculation.groupId);
  if (group?.error !== null) return { error: 'calculation-invalid-source' };
  let total: Fraction = { numerator: 0n, denominator: 1n };
  for (const row of group.rows) {
    if (calculation.where) {
      const condition = context.field(calculation.where.fieldId, row);
      if (condition.invalid) return { error: 'calculation-invalid-source' };
      if (condition.value === null) return { error: 'calculation-unavailable' };
      if (condition.value !== calculation.where.equals) continue;
    }
    const value = evaluateReference(context.field(calculation.fieldId, row));
    if (value === null) return { error: 'calculation-unavailable' };
    if (!('numerator' in value)) return 'error' in value ? value : { error: 'calculation-invalid-source' };
    total = add(total, value);
  }
  return total;
}

function concatenate(parts: readonly ContractCalculation[], context: CalculationContext): Evaluation {
  let text = '';
  for (const part of parts) {
    const result = evaluate(part, context);
    if (result === null || 'error' in result) return result;
    if (result.formatted) {
      const formatted = result.formatted();
      if (formatted === null) return { error: 'calculation-invalid-source' };
      text += formatted;
    } else if ('value' in result) {
      text += String(result.value);
    } else {
      const rounded = roundField(result, { decimalPlaces: MAX_CONTRACT_DECIMAL_PLACES });
      if (rounded.error) return { error: rounded.error };
      if (typeof rounded.value !== 'number') return null;
      text += formatNumber(rounded.value, 'pl-PL', { maximumFractionDigits: MAX_CONTRACT_DECIMAL_PLACES, useGrouping: false });
    }
  }
  return { value: text };
}

function add(left: Fraction, right: Fraction): Fraction {
  if (left.denominator === right.denominator) {
    return { numerator: left.numerator + right.numerator, denominator: left.denominator };
  }
  return {
    numerator: left.numerator * right.denominator + right.numerator * left.denominator,
    denominator: left.denominator * right.denominator,
  };
}

function binary(calculation: Extract<ContractCalculation, { kind: 'binary' }>, context: CalculationContext): Evaluation {
  const left = evaluate(calculation.left, context);
  const right = evaluate(calculation.right, context);
  if (left && !('numerator' in left)) return 'error' in left ? left : { error: 'calculation-invalid-source' };
  if (right && !('numerator' in right)) return 'error' in right ? right : { error: 'calculation-invalid-source' };
  if (calculation.operator === '/' && right?.numerator === 0n) return { error: 'calculation-division-by-zero' };
  if (left === null || right === null) return null;

  const a = left.numerator;
  const b = left.denominator;
  const c = right.numerator;
  const d = right.denominator;
  switch (calculation.operator) {
    case '>=': return { value: a * d >= c * b };
    case '+': return add(left, right);
    case '-': return { numerator: a * d - c * b, denominator: b * d };
    case '*': return { numerator: a * c, denominator: b * d };
    case '/': return c < 0n
      ? { numerator: -a * d, denominator: -b * c }
      : { numerator: a * d, denominator: b * c };
  }
}

function roundField(fraction: Fraction, rules: ContractFieldRules): CalculationResult {
  const { min = -CONTRACT_NUMERIC_LIMIT, max = CONTRACT_NUMERIC_LIMIT, decimalPlaces = 0 } = rules;
  const scale = 10n ** BigInt(decimalPlaces);
  const scaled = fraction.numerator * scale;
  const sign = scaled < 0n ? -1n : 1n;
  const remainder = scaled % fraction.denominator;
  const adjustment = remainder * sign * 2n >= fraction.denominator ? sign : 0n;
  const rounded = scaled / fraction.denominator + adjustment;

  const lower = toScaledBigInt(min, decimalPlaces);
  const upper = toScaledBigInt(max, decimalPlaces);
  if (lower === null || upper === null) return { value: null, error: 'calculation-precision-loss' };
  if (rounded < lower || rounded > upper) return { value: null, error: 'calculation-out-of-range' };
  const value = Number(`${rounded}e-${decimalPlaces}`);
  return toScaledBigInt(value, decimalPlaces) === rounded ? { value } : { value: null, error: 'calculation-precision-loss' };
}
