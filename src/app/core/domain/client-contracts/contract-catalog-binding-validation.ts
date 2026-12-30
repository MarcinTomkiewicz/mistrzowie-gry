import { CONFIGURATION_LIMITS } from '../../configs/client-contracts.config.ts';
import {
  CONTRACT_CATALOG_BINDING_KINDS,
  type ContractCatalogBinding,
  type ContractField,
  type ContractScope,
} from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { isNumericFieldKind } from './contract-scalar.ts';

function hasCatalogBindingShape(
  value: unknown,
): value is ContractCatalogBinding {
  return (
    isRecord(value) &&
    exactKeys(value, ['fieldId', 'source']) &&
    typeof value['fieldId'] === 'string' &&
    typeof value['source'] === 'string' &&
    Object.hasOwn(CONTRACT_CATALOG_BINDING_KINDS, value['source'])
  );
}

function matchesCatalogBindingField(
  field: ContractField,
  source: ContractCatalogBinding['source'],
): boolean {
  if (field.optionsFrom || field.rules.calculation) return false;
  switch (CONTRACT_CATALOG_BINDING_KINDS[source]) {
    case 'dynamic_select':
      if (field.kind !== 'select' || field.options.length) return false;
      if (source === 'addonId')
        return field.groupId !== undefined && field.visibleWhen === null;
      return field.groupId === undefined || source === 'priceVariantId';
    case 'text':
      return (
        field.kind === 'text' ||
        field.kind === 'multiline' ||
        (field.kind === 'select' && field.options.length > 0)
      );
    case 'number':
      return isNumericFieldKind(field.kind);
    case 'boolean':
      return field.kind === 'checkbox';
  }
}

export function allowsContractCatalogDefault(
  source: ContractCatalogBinding['source'],
  addon: ContractField | undefined,
): boolean {
  return (
    addon?.required === false &&
    CONTRACT_CATALOG_BINDING_KINDS[source] !== 'dynamic_select'
  );
}

/**
 * Each bound group needs its own addon selector, which may appear after its fields.
 * Only an optional selector permits manual rows with defaults in that group.
 */
export function isContractCatalogBindingList(
  value: unknown,
  fields: ContractScope['fields'],
): value is ContractCatalogBinding[] {
  if (!Array.isArray(value) || value.length > CONFIGURATION_LIMITS.fields)
    return false;
  const targets = new Map<ContractField, ContractCatalogBinding['source']>();
  const selectors = new Map<string | undefined, Map<string, ContractField>>();
  for (const binding of value) {
    if (!hasCatalogBindingShape(binding)) return false;
    const { fieldId, source } = binding;
    const field = fields.get(fieldId);
    if (
      !field ||
      targets.has(field) ||
      !matchesCatalogBindingField(field, source)
    )
      return false;
    targets.set(field, source);

    if (CONTRACT_CATALOG_BINDING_KINDS[source] === 'dynamic_select') {
      const scope =
        selectors.get(field.groupId) ?? new Map<string, ContractField>();
      if (scope.has(source)) return false;
      scope.set(source, field);
      selectors.set(field.groupId, scope);
    }
  }

  for (const [{ groupId, defaultValue }, source] of targets) {
    const addon = selectors.get(groupId)?.get('addonId');
    if (groupId !== undefined && !addon) return false;
    if (
      defaultValue !== undefined &&
      !allowsContractCatalogDefault(source, addon)
    )
      return false;
  }
  return true;
}
