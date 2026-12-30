import { CONTRACT_LABEL_LIMIT } from '../../configs/client-contracts.config.ts';
import {
  isBoundedLabelText,
  isTrimmedLabel,
} from '../../utils/label-validation.ts';

export function isContractLabel(value: unknown): value is string {
  return (
    typeof value === 'string' && isTrimmedLabel(value, CONTRACT_LABEL_LIMIT)
  );
}

/** Match PostgreSQL btrim(text), which strips only U+0020 by default. */
export function trimContractFamilyLabel(value: string): string {
  return value.replace(/^ +| +$/g, '');
}

export function isContractFamilyLabel(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    isBoundedLabelText(value, CONTRACT_LABEL_LIMIT) &&
    trimContractFamilyLabel(value) === value
  );
}
