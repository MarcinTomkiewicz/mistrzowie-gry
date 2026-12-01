import { CONTRACT_CALCULATION_CONSTANT, MAX_CONTRACT_DECIMAL_PLACES } from '../../configs/client-contracts.config.ts';
import type { ContractFieldRules } from '../../types/contract-template-configuration.ts';

export function toScaledFieldValue(value: unknown, { min, max, decimalPlaces = 0 }: ContractFieldRules): bigint | null {
  if (typeof value !== 'number' || (min !== undefined && value < min) || (max !== undefined && value > max)) return null;
  return toScaledBigInt(value, decimalPlaces);
}

export function toScaledBigInt(value: unknown, places: number): bigint | null {
  if (typeof value !== 'number' || !Number.isFinite(value) ||
      !Number.isInteger(places) || places < 0 || places > MAX_CONTRACT_DECIMAL_PLACES) return null;

  const [mantissa, exponent = '0'] = String(value).split('e');
  return scaleDecimal(mantissa, places + Number(exponent));
}

export function toScaledConstant(value: unknown): bigint | null {
  if (typeof value !== 'string' || CONTRACT_CALCULATION_CONSTANT.exec(value)?.[0] !== value) return null;
  return scaleDecimal(value, MAX_CONTRACT_DECIMAL_PLACES);
}

function scaleDecimal(mantissa: string, places: number): bigint | null {
  const [integer, fraction = ''] = mantissa.split('.');
  const coefficient = BigInt(integer + fraction);
  const shift = places - fraction.length;
  if (shift >= 0) return coefficient * 10n ** BigInt(shift);

  const divisor = 10n ** BigInt(-shift);
  return coefficient % divisor === 0n ? coefficient / divisor : null;
}
