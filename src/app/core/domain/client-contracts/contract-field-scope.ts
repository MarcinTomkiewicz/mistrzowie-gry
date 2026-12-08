import type { ContractField, ContractGroup, ContractScope, ContractVisibility } from '../../types/contract-template-configuration.ts';
import { contractExpressionKind, matchesContractExpressionKind, type ContractExpressionKind } from './contract-expression.ts';
import { isNumericFieldKind } from './contract-scalar.ts';

export function contractFieldScope(fields: readonly ContractField[], index: number): ContractScope {
  const groupId = fields[index]?.groupId;
  const laterGroups = new Set(fields.slice(index).map((field) => field.groupId));
  const groups = new Map<string, Map<string, ContractField>>();
  const earlier = new Map<string, ContractField>();
  for (const field of fields.slice(0, index)) {
    if (field.groupId === undefined || field.groupId === groupId) earlier.set(field.id, field);
    if (field.groupId === undefined || laterGroups.has(field.groupId)) continue;
    const group = groups.get(field.groupId) ?? new Map<string, ContractField>();
    group.set(field.id, field);
    groups.set(field.groupId, group);
  }
  return { fields: earlier, groups, ...(groupId === undefined ? {} : { groupId }) };
}

export function isOptionLabelField(field: ContractField): boolean {
  return field.kind === 'text' && field.required && field.visibleWhen === null;
}

export function isDynamicSource(field: ContractField, scope: ContractScope): boolean {
  if (!field.optionsFrom) return true;
  const label = scope.groups.get(field.optionsFrom.groupId)?.get(field.optionsFrom.labelFieldId);
  return field.kind === 'select' && !field.groupId && field.options.length === 0 &&
    field.defaultValue === undefined && label !== undefined && isOptionLabelField(label);
}

export function selectableContractGroups(groups: readonly ContractGroup[], scope: ContractScope) {
  return groups.flatMap((group) => {
    const labels = Array.from(scope.groups.get(group.id)?.values() ?? []).filter(isOptionLabelField);
    return labels.length ? [{ ...group, labels }] : [];
  });
}

export function contractLookups(scope: ContractScope, kind: ContractExpressionKind) {
  return Array.from(scope.fields.values()).flatMap((role) => {
    if (!role.optionsFrom) return [];
    return Array.from(scope.groups.get(role.optionsFrom.groupId)?.values() ?? []).flatMap((field) => {
      const node = { kind: 'lookup', selectId: role.id, fieldId: field.id } as const;
      return matchesContractExpressionKind(contractExpressionKind(field.kind), kind) ? [{ node, role, field }] : [];
    });
  });
}

export function contractConditionFields(fields: ContractScope['fields']): ContractField[] {
  return [...fields.values()].filter(({ kind, options }) => kind === 'checkbox' || (kind === 'select' && options.length > 0));
}

export function initialContractCondition(field: ContractField): ContractVisibility | undefined {
  const equals = field.kind === 'checkbox' ? true : field.kind === 'select' ? field.options[0]?.value : undefined;
  return equals === undefined ? undefined : { fieldId: field.id, equals };
}

export function contractSums(scope: ContractScope) {
  return Array.from(scope.groups, ([groupId, fields]) => [...fields.values()].flatMap((field) =>
    isNumericFieldKind(field.kind) ? [{ node: { kind: 'sum', groupId, fieldId: field.id } as const, field }] : [],
  )).flat();
}
