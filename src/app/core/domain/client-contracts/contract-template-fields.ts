import type {
  ContractCalculation,
  ContractField,
  ContractGroup,
  ContractPlacement,
  ContractTemplateConfiguration,
} from '../../types/contract-template-configuration';
import { isContractCatalogBindingList } from './contract-catalog-binding-validation';
import {
  calculationChildren,
  hasContractPlacementCondition,
} from './contract-expression';
import { contractFieldScope } from './contract-field-scope';
import {
  hasContiguousContractGroups,
  hasValidFieldReferences,
  matchesPlacementField,
} from './contract-template-validation';

export function contractCalculationSourceIds(
  fields: readonly ContractField[],
): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const field of fields)
    calculationReferences(field.rules.calculation, ids);
  return ids;
}

export function calculationReferences(
  calculation: ContractCalculation | undefined,
  ids = new Set<string>(),
): ReadonlySet<string> {
  if (!calculation) return ids;
  if ('fieldId' in calculation) ids.add(calculation.fieldId);
  if ('selectId' in calculation && calculation.selectId !== undefined)
    ids.add(calculation.selectId);
  if (calculation.kind === 'if') ids.add(calculation.condition.fieldId);
  if (calculation.kind === 'sum' && calculation.where)
    ids.add(calculation.where.fieldId);
  for (const child of calculationChildren(calculation))
    calculationReferences(child, ids);
  return ids;
}

export function updateContractFields(
  draft: ContractTemplateConfiguration,
  fields: ContractField[],
  groups = draft.groups,
) {
  const byId = new Map(fields.map((field) => [field.id, field]));
  const retainedGroups = new Set(groups?.map(({ id }) => id));
  const catalogBindings = draft.catalogBindings?.filter(({ fieldId }) =>
    byId.has(fieldId),
  );
  if (
    (draft.contractNumberFieldId && !byId.has(draft.contractNumberFieldId)) ||
    (catalogBindings && !isContractCatalogBindingList(catalogBindings, byId)) ||
    !hasContiguousContractGroups(fields, groups ?? []) ||
    fields.some(
      (field, index) =>
        !hasValidFieldReferences(
          field,
          contractFieldScope(fields, index),
          true,
        ),
    ) ||
    draft.layout?.pages.some(
      ({ repeat }) => repeat && !retainedGroups.has(repeat.groupId),
    )
  )
    return null;

  const retainedIndices: number[] = [];
  const placements = draft.placements.flatMap<ContractPlacement>(
    (placement, index) => {
      const field = byId.get(placement.fieldId);
      if (
        !field ||
        (placement.row && !retainedGroups.has(placement.row.groupId)) ||
        !matchesPlacementField(
          field,
          placement.kind,
          placement.kind === 'checkbox' ? placement.optionValue : null,
        )
      )
        return [];
      retainedIndices.push(index);
      return [
        placement.kind === 'text' && field.kind === 'multiline'
          ? { ...placement, multiline: true }
          : placement,
      ];
    },
  );
  if (
    placements.some(
      (placement) => !hasContractPlacementCondition(placement, byId),
    )
  )
    return null;
  return {
    configuration: {
      ...draft,
      fields,
      placements,
      ...(groups ? { groups } : {}),
      ...(catalogBindings ? { catalogBindings } : {}),
    },
    retainedIndices,
  };
}

export function newContractField(
  fields: readonly ContractField[],
  groups: readonly ContractGroup[],
  groupId?: string,
): ContractField {
  return {
    id: nextContractId(fields, groups, 'field'),
    label: '',
    kind: 'text',
    required: groupId !== undefined,
    options: [],
    visibleWhen: null,
    rules: {},
    ...(groupId ? { groupId } : {}),
  };
}

export function nextContractId(
  fields: readonly ContractField[],
  groups: readonly ContractGroup[],
  prefix: 'field' | 'group',
): string {
  const ids = new Set([...fields, ...groups].map(({ id }) => id));
  let sequence = 1;
  while (ids.has(prefix + '_' + sequence)) sequence++;
  return prefix + '_' + sequence;
}

export function moveContractField(
  fields: readonly ContractField[],
  id: string,
  delta: number,
): ContractField[] | null {
  const index = fields.findIndex((field) => field.id === id);
  const neighbor = index + delta;
  if (index < 0 || neighbor < 0 || neighbor >= fields.length) return null;
  const result = [...fields];
  if (fields[index].groupId === fields[neighbor].groupId) {
    [result[index], result[neighbor]] = [result[neighbor], result[index]];
    return result;
  }
  const first = Math.min(index, neighbor);
  const second = Math.max(index, neighbor);
  let from = first;
  let to = second + 1;
  const left = fields[first].groupId;
  const right = fields[second].groupId;
  while (left !== undefined && from > 0 && fields[from - 1].groupId === left)
    from--;
  while (
    right !== undefined &&
    to < fields.length &&
    fields[to].groupId === right
  )
    to++;
  result.splice(
    from,
    to - from,
    ...fields.slice(second, to),
    ...fields.slice(from, second),
  );
  return result;
}
