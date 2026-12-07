import { CONTRACT_CONSTANT_SCALE, CONTRACT_NUMERIC_LIMIT } from '../../configs/client-contracts.config';
import type {
  ContractCalculation, ContractCalculationError, ContractField, ContractValue,
} from '../../types/contract-template-configuration';
import { toScaledBigInt, toScaledConstant, toScaledFieldValue } from './contract-decimal';

type Fraction = { numerator: bigint; denominator: bigint };
type Evaluation = Fraction | { value: Exclude<ContractValue, null> } | { error: ContractCalculationError } | null;
type Reference = { field?: ContractField; value: ContractValue; invalid?: boolean };
type ReadReference = (node: Extract<ContractCalculation, { kind: 'field' | 'lookup' | 'rowNumber' }>) => Reference;
type CalculationResult = { value: ContractValue; error?: ContractCalculationError };

export function evaluateContractCalculation(field: ContractField, expression: ContractCalculation, read: ReadReference): CalculationResult {
  const result = evaluate(expression, read);
  if (result === null) return { value: null };
  if ('error' in result) return { value: null, error: result.error };
  if ('value' in result) return result;
  return roundField(result, field);
}

function evaluate(calculation: ContractCalculation, read: ReadReference): Evaluation {
  switch (calculation.kind) {
    case 'field':
    case 'lookup':
    case 'rowNumber': {
      const { field, value, invalid } = read(calculation);
      if (invalid) return { error: 'calculation-invalid-source' };
      if (value === null) return null;
      if (typeof value !== 'number') return { value };
      const numerator = toScaledFieldValue(value, field?.rules ?? {});
      return numerator === null ? { error: 'calculation-invalid-source' } :
        { numerator, denominator: 10n ** BigInt(field?.rules.decimalPlaces ?? 0) };
    }
    case 'constant': {
      const numerator = toScaledConstant(calculation.value);
      return numerator === null ? { error: 'calculation-invalid-source' } : { numerator, denominator: CONTRACT_CONSTANT_SCALE };
    }
    case 'binary': return binary(calculation, read);
    default: return { error: 'calculation-unavailable' };
  }
}

function binary(calculation: Extract<ContractCalculation, { kind: 'binary' }>, read: ReadReference): Evaluation {
  const left = evaluate(calculation.left, read);
  const right = evaluate(calculation.right, read);
  if (left && !('numerator' in left)) return 'error' in left ? left : { error: 'calculation-invalid-source' };
  if (right && !('numerator' in right)) return 'error' in right ? right : { error: 'calculation-invalid-source' };
  if (calculation.operator === '/' && right?.numerator === 0n) return { error: 'calculation-division-by-zero' };
  if (left === null || right === null) return null;

  const a = left.numerator;
  const b = left.denominator;
  const c = right.numerator;
  const d = right.denominator;
  switch (calculation.operator) {
    case '+': return { numerator: a * d + c * b, denominator: b * d };
    case '-': return { numerator: a * d - c * b, denominator: b * d };
    case '*': return { numerator: a * c, denominator: b * d };
    case '/': return c < 0n
      ? { numerator: -a * d, denominator: -b * c }
      : { numerator: a * d, denominator: b * c };
  }
}

function roundField(fraction: Fraction, field: ContractField): CalculationResult {
  const { min = -CONTRACT_NUMERIC_LIMIT, max = CONTRACT_NUMERIC_LIMIT, decimalPlaces = 0 } = field.rules;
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
