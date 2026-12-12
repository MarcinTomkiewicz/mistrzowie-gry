import { CONTRACT_NUMERIC_LIMIT, CONTRACT_TEXT_LIMIT } from '../../configs/client-contracts.config.ts';
import type { ContractField, ContractFieldKind, ContractFieldOption, ContractScalarError, ContractValue } from '../../types/contract-template-configuration.ts';
import { isValidIsoDate } from '../../utils/date.ts';
import { normalizeText } from '../../utils/normalize-text.ts';
import { isValidTime } from '../../utils/time-format.ts';
import { toScaledFieldValue } from './contract-decimal.ts';

// Keep the runtime format of Angular's Validators.email, including its length limits.
const emailPattern = /^(?=.{1,254}$)(?=.{1,64}@)[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/u;

export function isTextFieldKind(kind: ContractFieldKind): boolean {
  return kind === 'text' || kind === 'multiline' || kind === 'email';
}

export function isNumericFieldKind(kind: ContractFieldKind | undefined): boolean {
  return kind === 'integer' || kind === 'decimal';
}

export function findContractOption(field: ContractField | undefined, value: unknown) {
  return field?.kind === 'select' ? field.options.find((option) => option.value === value) : undefined;
}

export function contractScalarError(
  field: ContractField, value: ContractValue, options: readonly ContractFieldOption[] = field.options,
): ContractScalarError | null {
  const { required } = field;
  if (value === null || (isTextFieldKind(field.kind) && typeof value === 'string' && !normalizeText(value))) {
    return required ? 'required' : null;
  }
  switch (field.kind) {
    case 'checkbox': return typeof value !== 'boolean' ? 'invalid' : required && !value ? 'required' : null;
    case 'date': return isValidIsoDate(value) ? null : 'invalid';
    case 'time': return isValidTime(value) ? null : 'invalid';
    case 'select': return options.some((option) => option.value === value) ? null : 'invalid';
    case 'integer':
    case 'decimal':
      return toScaledFieldValue(value, field.rules) !== null ? null : 'invalid';
    default: {
      if (typeof value !== 'string') return 'invalid';
      if (!fitsTextBounds(field, value.trim())) return 'invalid';
      return field.kind === 'email' && !emailPattern.test(value) ? 'email' : null;
    }
  }
}

export function isContractDefaultValue(field: ContractField, value: unknown): boolean {
  if (value === null || (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean')) return false;
  if (isTextFieldKind(field.kind)) {
    if (typeof value !== 'string' || !value || value !== value.replace(/^ +| +$/gu, '') ||
        [...value].length > CONTRACT_TEXT_LIMIT || !fitsTextBounds(field, value) ||
        /\p{Cc}/u.test(field.kind === 'multiline' ? value.replaceAll('\n', '') : value)) return false;
    if (field.kind !== 'email') return true;
    const at = value.indexOf('@');
    return [...value].length <= 254 && at >= 1 && [...value.slice(0, at)].length <= 64 && /^[^\s@]+@[^\s@]+$/u.test(value);
  }
  if (typeof value === 'number' && Math.abs(value) > CONTRACT_NUMERIC_LIMIT) return false;
  return contractScalarError({ ...field, required: false }, value) === null;
}

function fitsTextBounds({ rules: { minLength = 0, maxLength = Infinity } }: ContractField, value: string): boolean {
  const length = [...value].length;
  return length >= minLength && length <= maxLength;
}
