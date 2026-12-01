import { calculationReferences } from '../../../core/domain/client-contracts/contract-template-fields';
import { findContractOption } from '../../../core/domain/client-contracts/contract-template-validation';
import type { ContractField, ContractPlacement } from '../../../core/types/contract-template-configuration';
import type { CommonValuesTranslations } from '../../../core/types/i18n/common';

export function contractConditionOptions(
  field: ContractField | undefined,
  labels: Pick<CommonValuesTranslations, 'yes' | 'no' | 'notProvided'>,
): { value: string | boolean; label: string }[] {
  if (field?.kind === 'checkbox') return [{ value: true, label: labels.yes }, { value: false, label: labels.no }];
  return field?.kind === 'select'
    ? field.options.map(({ value, label }) => ({ value, label: label.trim() ? label : labels.notProvided })) : [];
}

type FieldsById = ReadonlyMap<string, { field: ContractField; label: string }>;

export function contractDependencyLabels(
  fields: FieldsById, labels: CommonValuesTranslations,
): Partial<Record<string, string>> {
  return Object.fromEntries(Array.from(fields, ([id, { field: { visibleWhen, rules } }]) => {
    const dependencies = [...calculationReferences(rules.calculation)].map((fieldId) => fields.get(fieldId)?.label);
    if (visibleWhen) {
      const source = fields.get(visibleWhen.fieldId);
      const option = findContractOption(source?.field, visibleWhen.equals);
      const value = source?.field.kind === 'checkbox' && typeof visibleWhen.equals === 'boolean'
        ? (visibleWhen.equals ? labels.yes : labels.no)
        : option && (option.label.trim() ? option.label : labels.notProvided);
      if (value !== undefined) dependencies.unshift(`${source?.label} = ${value}`);
    }
    return [id, dependencies.length ? dependencies.join(' · ') : undefined];
  }));
}

export function contractPlacementRows(
  placements: readonly ContractPlacement[], fields: FieldsById, notProvided: string,
) {
  return placements.map((placement, index) => {
    const field = fields.get(placement.fieldId);
    const option = placement.kind === 'checkbox' && placement.optionValue !== null
      ? findContractOption(field?.field, placement.optionValue) : undefined;
    return {
      index, page: placement.page, fieldLabel: field?.label,
      optionLabel: option && (option.label.trim() ? option.label : notProvided),
    };
  });
}
