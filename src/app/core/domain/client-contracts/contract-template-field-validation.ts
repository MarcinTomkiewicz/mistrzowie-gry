import {
  CONFIGURATION_LIMITS,
  CONTRACT_FIELD_ID,
  CONTRACT_NUMERIC_LIMIT,
  CONTRACT_OPTION_VALUE,
  CONTRACT_TEXT_LIMIT,
  MAX_CONTRACT_DECIMAL_PLACES,
} from '../../configs/client-contracts.config.ts';
import {
  CONTRACT_FIELD_KINDS,
  type ContractField,
  type ContractFieldKind,
  type ContractGroup,
  type ContractScope,
} from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { toScaledBigInt } from './contract-decimal.ts';
import {
  isContractCalculation,
  isContractCondition,
} from './contract-expression.ts';
import { contractFieldScope, isDynamicSource } from './contract-field-scope.ts';
import { isContractLabel } from './contract-label-validation.ts';
import {
  isContractDefaultValue,
  isNumericFieldKind,
  isTextFieldKind,
} from './contract-scalar.ts';
import { integerBetween, numberBetween } from './contract-shape.ts';

function isTemplateFieldOrGroupId(value: unknown): value is string {
  return typeof value === 'string' && CONTRACT_FIELD_ID.test(value);
}

export function isContractGroup(value: unknown): value is ContractGroup {
  return (
    isRecord(value) &&
    exactKeys(value, ['id', 'label', 'minRows', 'maxRows']) &&
    isTemplateFieldOrGroupId(value['id']) &&
    isContractLabel(value['label']) &&
    integerBetween(value['maxRows'], 1, CONFIGURATION_LIMITS.rows) &&
    integerBetween(value['minRows'], 0, value['maxRows'])
  );
}

/** Each declared group must occur in exactly one uninterrupted run of fields. */
export function hasContiguousContractGroups(
  fields: readonly ContractField[],
  groups: readonly ContractGroup[],
): boolean {
  const remaining = new Set(groups.map(({ id }) => id));
  let previous: string | undefined;
  for (const { groupId } of fields) {
    if (groupId === previous) continue;
    previous = groupId;
    if (groupId !== undefined && !remaining.delete(groupId)) return false;
  }
  return remaining.size === 0;
}

/** Field edits use referencesOnly for calculations. Saving checks the full expression. */
export function hasValidFieldReferences(
  field: ContractField,
  scope: ContractScope,
  referencesOnly = false,
): boolean {
  const { visibleWhen, rules, kind } = field;
  return (
    (visibleWhen === null || isContractCondition(visibleWhen, scope.fields)) &&
    isDynamicSource(field, scope) &&
    (rules.calculation === undefined ||
      isContractCalculation(rules.calculation, scope, kind, referencesOnly))
  );
}

/** Resolve conditions, dynamic options and calculations only after checking all field shapes. */
export function isContractFieldList(
  fields: unknown,
  groups: readonly ContractGroup[],
): fields is ContractField[] {
  return (
    Array.isArray(fields) &&
    fields.length <= CONFIGURATION_LIMITS.fields &&
    fields.every(hasTemplateFieldDefinitionShape) &&
    hasContiguousContractGroups(fields, groups) &&
    fields.every((field, index) =>
      hasValidFieldReferences(field, contractFieldScope(fields, index)),
    )
  );
}

function hasTemplateFieldDefinitionShape(
  value: unknown,
): value is ContractField {
  const keys = [
    'id',
    'label',
    'kind',
    'required',
    'options',
    'visibleWhen',
    'rules',
  ];
  if (
    !isRecord(value) ||
    !exactKeys(value, keys, [
      'formOnly',
      'groupId',
      'defaultValue',
      'optionsFrom',
    ])
  )
    return false;

  const { id, label, required, options, rules, optionsFrom } = value;
  const kind = CONTRACT_FIELD_KINDS.find((item) => item === value['kind']);
  if (
    !isTemplateFieldOrGroupId(id) ||
    !isContractLabel(label) ||
    !kind ||
    typeof required !== 'boolean' ||
    !isValidFieldOptionList(options, kind) ||
    !isValidFieldRuleSet(rules, kind) ||
    (Object.hasOwn(value, 'formOnly') &&
      typeof value['formOnly'] !== 'boolean') ||
    (Object.hasOwn(value, 'groupId') &&
      !isTemplateFieldOrGroupId(value['groupId'])) ||
    (Object.hasOwn(value, 'optionsFrom') &&
      (!isRecord(optionsFrom) ||
        !exactKeys(optionsFrom, ['groupId', 'labelFieldId']) ||
        !isTemplateFieldOrGroupId(optionsFrom['groupId']) ||
        !isTemplateFieldOrGroupId(optionsFrom['labelFieldId'])))
  )
    return false;

  if (!Object.hasOwn(value, 'defaultValue')) return true;
  return (
    !Object.hasOwn(rules, 'calculation') &&
    isContractDefaultValue(
      { id, label, kind, required, options, rules, visibleWhen: null },
      value['defaultValue'],
    )
  );
}

function isValidFieldOptionList(
  value: unknown,
  kind: ContractFieldKind,
): value is ContractField['options'] {
  if (!Array.isArray(value) || value.length > CONFIGURATION_LIMITS.options)
    return false;
  if (kind !== 'select') return value.length === 0;
  const keys = new Set<string>();
  for (const option of value) {
    if (!isRecord(option) || !exactKeys(option, ['value', 'label']))
      return false;
    const { value: key, label } = option;
    if (
      typeof key !== 'string' ||
      !CONTRACT_OPTION_VALUE.test(key) ||
      keys.has(key) ||
      !isContractLabel(label)
    )
      return false;
    keys.add(key);
  }
  return true;
}

function isValidFieldRuleSet(
  value: unknown,
  kind: ContractFieldKind,
): value is ContractField['rules'] {
  if (!isRecord(value)) return false;
  const calculation = kind === 'select' ? [] : ['calculation'];
  if (Object.hasOwn(value, 'calculation') && !isRecord(value['calculation']))
    return false;
  if (isTextFieldKind(kind)) {
    const { minLength, maxLength } = value;
    return (
      exactKeys(value, [], [...calculation, 'minLength', 'maxLength']) &&
      (!Object.hasOwn(value, 'minLength') ||
        integerBetween(minLength, 0, CONTRACT_TEXT_LIMIT)) &&
      (!Object.hasOwn(value, 'maxLength') ||
        integerBetween(maxLength, 1, CONTRACT_TEXT_LIMIT)) &&
      areFieldBoundsOrdered(minLength, maxLength)
    );
  }
  if (!isNumericFieldKind(kind)) return exactKeys(value, [], calculation);
  const { min, max, decimalPlaces } = value;
  const places = kind === 'decimal' ? decimalPlaces : 0;
  return (
    exactKeys(value, kind === 'decimal' ? ['decimalPlaces'] : [], [
      ...calculation,
      'min',
      'max',
    ]) &&
    integerBetween(places, 0, MAX_CONTRACT_DECIMAL_PLACES) &&
    areFieldBoundsOrdered(min, max) &&
    ['min', 'max'].every(
      (key) =>
        !Object.hasOwn(value, key) ||
        (numberBetween(
          value[key],
          -CONTRACT_NUMERIC_LIMIT,
          CONTRACT_NUMERIC_LIMIT,
        ) &&
          toScaledBigInt(value[key], places) !== null),
    )
  );
}

function areFieldBoundsOrdered(min: unknown, max: unknown): boolean {
  return typeof min !== 'number' || typeof max !== 'number' || min <= max;
}
