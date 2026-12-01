import type {
  ContractCalculation, ContractField, ContractPlacement, ContractTemplateConfiguration,
} from '../../types/contract-template-configuration';
import { isNumericFieldKind, matchesPlacementField, matchesVisibilityValue } from './contract-template-validation';

export function contractCalculationSourceIds(fields: readonly ContractField[]): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const { rules } of fields) calculationReferences(rules.calculation, ids);
  return ids;
}

export function findInvalidCalculationDependency(fields: readonly ContractField[]): ContractField | undefined {
  const earlier = new Set<string>();
  for (const field of fields) {
    if ([...calculationReferences(field.rules.calculation)].some((id) => !earlier.has(id))) return field;
    if (isNumericFieldKind(field.kind)) earlier.add(field.id);
  }
  return undefined;
}

export function calculationReferences(calculation: ContractCalculation | undefined, ids = new Set<string>()): ReadonlySet<string> {
  if (calculation?.kind === 'field') ids.add(calculation.fieldId);
  if (calculation?.kind === 'binary') {
    calculationReferences(calculation.left, ids);
    calculationReferences(calculation.right, ids);
  }
  return ids;
}

export function updateContractFields(draft: ContractTemplateConfiguration, fields: ContractField[]) {
  const byId = new Map(fields.map((field) => [field.id, field]));
  const retainedIndices: number[] = [];
  const placements = draft.placements.flatMap<ContractPlacement>((placement, index) => {
    const field = byId.get(placement.fieldId);
    if (!field || !matchesPlacementField(field, placement.kind, placement.kind === 'checkbox' ? placement.optionValue : null)) return [];
    retainedIndices.push(index);
    return [placement.kind === 'text' && field.kind === 'multiline' ? { ...placement, multiline: true } : placement];
  });
  const updatedFields = fields.map((field) => {
    const condition = field.visibleWhen;
    if (!condition || matchesVisibilityValue(byId.get(condition.fieldId), condition.equals)) return field;
    return { ...field, visibleWhen: null };
  });
  return { configuration: { ...draft, fields: updatedFields, placements }, retainedIndices };
}
