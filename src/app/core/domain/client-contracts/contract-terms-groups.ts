import type { ContractTemplateConfiguration } from '../../types/contract-template-configuration';
import type {
  ContractTermsDraft,
  LinkedPreparation,
} from '../../types/contract-terms-form';

export function contractAddonGroups(
  configuration: ContractTemplateConfiguration,
) {
  const selectors = new Set(
    configuration.catalogBindings
      ?.filter((b) => b.source === 'addonId')
      .map((b) => b.fieldId),
  );
  const bound = new Map(
    configuration.fields
      .filter((field) => selectors.has(field.id))
      .map((field) => [field.groupId, field.required]),
  );
  return (configuration.groups ?? []).flatMap((group) => {
    const required = bound.get(group.id);
    return required === undefined ? [] : [{ ...group, required }];
  });
}

export function contractGroupCapacity(
  groups: LinkedPreparation['groups'],
  { lines, includedPlacements, logisticsLines, mealDays }: ContractTermsDraft,
) {
  const counts = new Map<string, number>();
  for (const { groupId } of [
    ...lines,
    ...includedPlacements,
    ...logisticsLines,
    ...mealDays,
  ]) {
    if (groupId !== null) counts.set(groupId, (counts.get(groupId) ?? 0) + 1);
  }
  return groups.map((group) => {
    const count = counts.get(group.id) ?? 0;
    const min = group.required ? group.minRows : 0;
    return {
      group,
      count,
      min,
      full: count >= group.maxRows,
      invalid: count < min || count > group.maxRows,
    };
  });
}
