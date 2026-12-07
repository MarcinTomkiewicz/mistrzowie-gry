import type { ContractField, ContractValue } from '../../types/contract-template-configuration';
import { formatDateLabel, isValidIsoDate } from '../../utils/date';
import { formatNumber } from '../../utils/number-format';

export function formatContractValue(field: ContractField, value: Exclude<ContractValue, null>, options = field.options): string | null {
  switch (field.kind) {
    case 'select': return options.find((option) => option.value === value)?.label ?? null;
    case 'date': return isValidIsoDate(value) ? formatDateLabel(value) : null;
    case 'integer':
    case 'decimal': {
      const places = field.rules.decimalPlaces ?? 0;
      return typeof value === 'number' ? formatNumber(value, 'pl-PL', {
        minimumFractionDigits: places, maximumFractionDigits: places, useGrouping: false,
      }) : null;
    }
    default: return typeof value === 'string' ? value : null;
  }
}
