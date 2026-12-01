import { CONTRACT_CONSTANT_SCALE, CONTRACT_NUMERIC_LIMIT } from '../../configs/client-contracts.config.ts';
import type {
  ContractCalculation,
  ContractCalculationError,
  ContractField,
  ContractValue,
  ContractValues,
} from '../../types/contract-template-configuration.ts';
import { toScaledBigInt, toScaledConstant, toScaledFieldValue } from './contract-decimal.ts';
import { isNumericFieldKind } from './contract-template-validation.ts';

type Fraction = { numerator: bigint; denominator: bigint };
type Evaluation = Fraction | ContractCalculationError | null;

export function resolveContractValues(fields: readonly ContractField[], input: ContractValues) {
  const visible: ContractField[] = [];
  const values = new Map<string, ContractValue>();
  const numericSources = new Map<string, Evaluation>();
  const errors = new Map<string, ContractCalculationError>();

  for (const field of fields) {
    const { id, kind, rules, required, visibleWhen } = field;
    if (visibleWhen && values.get(visibleWhen.fieldId) !== visibleWhen.equals) continue;
    visible.push(field);

    if (!rules.calculation) {
      const value = Object.hasOwn(input, id) ? input[id] : null;
      values.set(id, value);
      if (isNumericFieldKind(kind)) numericSources.set(id, resolveNumericSource(field, value));
      continue;
    }

    const result = evaluate(rules.calculation, numericSources);
    const rounded = result === null || typeof result === 'string' ? result : roundField(result, field);
    if (rounded !== null && typeof rounded !== 'string') {
      values.set(id, rounded.value);
      numericSources.set(id, rounded.fraction);
    } else {
      values.set(id, null);
      numericSources.set(id, rounded);
      if (typeof rounded === 'string') errors.set(id, rounded);
      else if (required) errors.set(id, 'calculation-unavailable');
    }
  }

  return { visible, values: Object.fromEntries(values), errors };
}

function resolveNumericSource(field: ContractField, value: ContractValue): Evaluation {
  if (value === null) return null;
  const decimalPlaces = field.rules.decimalPlaces ?? 0;
  const numerator = toScaledFieldValue(value, field.rules);
  return numerator === null ? 'calculation-invalid-source' : { numerator, denominator: 10n ** BigInt(decimalPlaces) };
}

function evaluate(calculation: ContractCalculation, sources: ReadonlyMap<string, Evaluation>): Evaluation {
  if (calculation.kind === 'field') {
    const source = sources.get(calculation.fieldId) ?? null;
    return typeof source === 'string' ? 'calculation-invalid-source' : source;
  }
  if (calculation.kind === 'constant') {
    const numerator = toScaledConstant(calculation.value);
    return numerator === null ? 'calculation-invalid-source' : { numerator, denominator: CONTRACT_CONSTANT_SCALE };
  }
  const left = evaluate(calculation.left, sources);
  const right = evaluate(calculation.right, sources);
  if (typeof left === 'string') return left;
  if (typeof right === 'string') return right;
  if (calculation.operator === '/' && right?.numerator === 0n) return 'calculation-division-by-zero';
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

function roundField(fraction: Fraction, field: ContractField) {
  const { min = -CONTRACT_NUMERIC_LIMIT, max = CONTRACT_NUMERIC_LIMIT, decimalPlaces = 0 } = field.rules;
  const scale = 10n ** BigInt(decimalPlaces);
  const scaled = fraction.numerator * scale;
  const sign = scaled < 0n ? -1n : 1n;
  const remainder = scaled % fraction.denominator;
  const adjustment = remainder * sign * 2n >= fraction.denominator ? sign : 0n;
  const rounded = scaled / fraction.denominator + adjustment;

  const lower = toScaledBigInt(min, decimalPlaces);
  const upper = toScaledBigInt(max, decimalPlaces);
  if (lower === null || upper === null) return 'calculation-precision-loss' as const;
  if (rounded < lower || rounded > upper) return 'calculation-out-of-range' as const;
  const value = Number(`${rounded}e-${decimalPlaces}`);
  if (toScaledBigInt(value, decimalPlaces) !== rounded) return 'calculation-precision-loss' as const;
  return { value, fraction: { numerator: rounded, denominator: scale } };
}
