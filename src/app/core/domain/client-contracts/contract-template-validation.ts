import {
  CONFIGURATION_LIMITS, CONTRACT_FIELD_ID, CONTRACT_LABEL_LIMIT, CONTRACT_NUMERIC_LIMIT, CONTRACT_OPTION_VALUE,
  CONTRACT_PDF_LIMITS, CONTRACT_TEXT_LIMIT, MAX_CONTRACT_DECIMAL_PLACES,
} from '../../configs/client-contracts.config.ts';
import {
  CONTRACT_FIELD_KINDS, type ConfigurationIssue, type ContractField, type ContractFieldKind, type ContractGroup,
  type ContractPage, type ContractPlacement, type ContractScope, type ContractTemplateConfiguration,
} from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { toScaledBigInt } from './contract-decimal.ts';
import { hasContractPlacementCondition, isContractCalculation, isContractCondition } from './contract-expression.ts';
import { contractFieldScope, isDynamicSource } from './contract-field-scope.ts';
import { contractPageRepeat, isContractLayout } from './contract-layout-validation.ts';
import { findContractOption, isContractDefaultValue, isNumericFieldKind, isTextFieldKind } from './contract-scalar.ts';
import { fitsContractPage, integerBetween, isContractArea, isContractFont, numberBetween } from './contract-shape.ts';

const { minDimension, maxDimension } = CONTRACT_PDF_LIMITS;
const limits = CONFIGURATION_LIMITS;

export function isContractLabel(value: unknown): value is string {
  return isBoundedLabel(value) && value.trim() === value;
}

export function trimContractFamilyLabel(value: string): string {
  // PostgreSQL btrim(text) removes only spaces by default.
  return value.replace(/^ +| +$/g, '');
}

export function isContractFamilyLabel(value: unknown): value is string {
  return isBoundedLabel(value) && trimContractFamilyLabel(value) === value;
}

function isBoundedLabel(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && [...value].length <= CONTRACT_LABEL_LIMIT && !/\p{Cc}/u.test(value);
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && CONTRACT_FIELD_ID.test(value);
}

export function isContractNumberField(field: ContractField, placements: readonly ContractPlacement[]): boolean {
  return field.groupId === undefined && field.kind === 'text' && field.required && !field.formOnly &&
    field.visibleWhen === null && field.defaultValue === undefined && field.optionsFrom === undefined &&
    !field.options.length && !Object.keys(field.rules).length &&
    placements.every((placement) => placement.fieldId !== field.id || (placement.kind === 'text' &&
      !placement.multiline && !placement.row && !placement.visibleWhen));
}

export function isContractConfiguration(value: unknown): value is ContractTemplateConfiguration {
  if (!isRecord(value) || !exactKeys(value, ['pages', 'fields', 'placements'], ['groups', 'layout', 'contractNumberFieldId'])) return false;
  const { pages, fields, placements, layout } = value;
  const groups = Object.hasOwn(value, 'groups') ? value['groups'] : [];
  if (!isContractPages(pages) || !Array.isArray(groups) || groups.length > limits.groups || !groups.every(isGroup) ||
      !Array.isArray(fields) || fields.length > limits.fields || !fields.every(isField) ||
      !Array.isArray(placements) || placements.length > limits.placements) return false;

  const groupsById = new Map(groups.map((group) => [group.id, group]));
  const fieldsById = new Map(fields.map((field) => [field.id, field]));
  if (groupsById.size !== groups.length || fieldsById.size !== fields.length ||
      fields.some(({ id }) => groupsById.has(id)) || !hasContiguousContractGroups(fields, groups) ||
      fields.some((field, index) => !hasValidFieldReferences(field, contractFieldScope(fields, index)))) return false;

  if (!placements.every((placement: unknown) => isPlacement(placement, fieldsById, groupsById))) return false;
  if (Object.hasOwn(value, 'contractNumberFieldId')) {
    const id = value['contractNumberFieldId'];
    const field = isId(id) && fieldsById.get(id);
    if (!field || !isContractNumberField(field, placements)) return false;
  }
  if (Object.hasOwn(value, 'layout') && layout === undefined) return false;
  if (layout !== undefined && !isContractLayout(layout, pages, groupsById, placements)) return false;

  const seen = new Set<string>();
  for (const placement of placements) {
    const field = fieldsById.get(placement.fieldId);
    const { fieldId, page, x, y, width, height, row, visibleWhen } = placement;
    const repeat = contractPageRepeat(layout, page);
    if (!field || (field.groupId !== undefined && field.groupId !== row?.groupId)) return false;
    if (row && (repeat ? row.groupId !== repeat.groupId || row.index > repeat.capacity :
      row.index > (groupsById.get(row.groupId)?.maxRows ?? 0))) return false;
    if (!hasContractPlacementCondition(placement, fieldsById)) return false;
    const appearance = placement.kind === 'text'
      ? ['text', placement.multiline, placement.font.sizePt, placement.font.minSizePt]
      : ['checkbox', placement.optionValue];
    const key = JSON.stringify([fieldId, page, x, y, width, height, row?.groupId, row?.index,
      visibleWhen?.fieldId, visibleWhen?.equals, appearance]);
    if (seen.has(key)) return false;
    seen.add(key);
  }

  return new TextEncoder().encode(JSON.stringify(value)).byteLength <= limits.bytes;
}

function isGroup(value: unknown): value is ContractGroup {
  return isRecord(value) && exactKeys(value, ['id', 'label', 'minRows', 'maxRows']) &&
    isId(value['id']) && isContractLabel(value['label']) && integerBetween(value['maxRows'], 1, limits.rows) &&
    integerBetween(value['minRows'], 0, value['maxRows']);
}

export function hasContiguousContractGroups(fields: readonly ContractField[], groups: readonly ContractGroup[]): boolean {
  const seen = new Set<string>();
  const declared = new Set(groups.map(({ id }) => id));
  let previous: string | undefined;
  for (const { groupId } of fields) {
    if (groupId !== previous && groupId !== undefined) {
      if (!declared.has(groupId) || seen.has(groupId)) return false;
      seen.add(groupId);
    }
    previous = groupId;
  }
  return seen.size === declared.size;
}

export function hasValidFieldReferences(field: ContractField, scope: ContractScope, referencesOnly = false): boolean {
  return (field.visibleWhen === null || isContractCondition(field.visibleWhen, scope.fields)) &&
    isDynamicSource(field, scope) &&
    (field.rules.calculation === undefined || isContractCalculation(field.rules.calculation, scope, field.kind, referencesOnly));
}

export function isContractPages(value: unknown): value is ContractPage[] {
  return Array.isArray(value) && value.length <= limits.pages &&
    value.every((page: unknown) => isRecord(page) && exactKeys(page, ['width', 'height']) &&
      numberBetween(page['width'], minDimension, maxDimension) && numberBetween(page['height'], minDimension, maxDimension));
}

function isField(value: unknown): value is ContractField {
  const keys = ['id', 'label', 'kind', 'required', 'options', 'visibleWhen', 'rules'];
  if (!isRecord(value) || !exactKeys(value, keys, ['formOnly', 'groupId', 'defaultValue', 'optionsFrom'])) return false;
  const { id, label, kind, required, options, rules, optionsFrom, defaultValue } = value;
  if (!isId(id) || !isContractLabel(label) || !isKind(kind) || typeof required !== 'boolean' ||
      !isOptions(options, kind) || !isRules(rules, kind) ||
      (Object.hasOwn(value, 'formOnly') && typeof value['formOnly'] !== 'boolean') ||
      (Object.hasOwn(value, 'groupId') && !isId(value['groupId'])) ||
      (Object.hasOwn(value, 'optionsFrom') && (!isRecord(optionsFrom) ||
        !exactKeys(optionsFrom, ['groupId', 'labelFieldId']) || !isId(optionsFrom['groupId']) || !isId(optionsFrom['labelFieldId'])))) {
    return false;
  }
  return !Object.hasOwn(value, 'defaultValue') ||
    (!Object.hasOwn(rules, 'calculation') &&
      isContractDefaultValue({ id, label, kind, required, options, rules, visibleWhen: null }, defaultValue));
}

function isKind(value: unknown): value is ContractFieldKind {
  return CONTRACT_FIELD_KINDS.some((kind) => kind === value);
}

function isOptions(value: unknown, kind: ContractFieldKind): value is ContractField['options'] {
  if (!Array.isArray(value) || value.length > limits.options) return false;
  if (kind !== 'select') return value.length === 0;
  const keys = new Set<string>();
  for (const option of value) {
    if (!isRecord(option) || !exactKeys(option, ['value', 'label'])) return false;
    const { value: key, label } = option;
    if (typeof key !== 'string' || !CONTRACT_OPTION_VALUE.test(key) || keys.has(key) || !isContractLabel(label)) return false;
    keys.add(key);
  }
  return true;
}

export function matchesPlacementField(field: ContractField, kind: unknown, option: unknown): boolean {
  if (field.formOnly) return false;
  return kind === 'text' ? field.kind !== 'checkbox' :
    kind === 'checkbox' && (field.kind === 'checkbox' ? option === null : findContractOption(field, option) !== undefined);
}

function isRules(value: unknown, kind: ContractFieldKind): value is ContractField['rules'] {
  if (!isRecord(value)) return false;
  const calculation = kind === 'select' ? [] : ['calculation'];
  if (Object.hasOwn(value, 'calculation') && !isRecord(value['calculation'])) return false;
  if (isTextFieldKind(kind)) {
    const { minLength, maxLength } = value;
    return exactKeys(value, [], [...calculation, 'minLength', 'maxLength']) &&
      (!Object.hasOwn(value, 'minLength') || integerBetween(minLength, 0, CONTRACT_TEXT_LIMIT)) &&
      (!Object.hasOwn(value, 'maxLength') || integerBetween(maxLength, 1, CONTRACT_TEXT_LIMIT)) &&
      orderedBounds(minLength, maxLength);
  }
  if (!isNumericFieldKind(kind)) return exactKeys(value, [], calculation);
  const { min, max, decimalPlaces } = value;
  const places = kind === 'decimal' ? decimalPlaces : 0;
  return exactKeys(value, kind === 'decimal' ? ['decimalPlaces'] : [], [...calculation, 'min', 'max']) &&
    integerBetween(places, 0, MAX_CONTRACT_DECIMAL_PLACES) && orderedBounds(min, max) && ['min', 'max'].every((key) =>
      !Object.hasOwn(value, key) ||
      (numberBetween(value[key], -CONTRACT_NUMERIC_LIMIT, CONTRACT_NUMERIC_LIMIT) && toScaledBigInt(value[key], places) !== null));
}

function isPlacement(
  value: unknown, fields: ReadonlyMap<string, ContractField>, groups: ReadonlyMap<string, ContractGroup>,
): value is ContractPlacement {
  if (!isRecord(value)) return false;
  const { fieldId, page, kind, multiline, font, optionValue, row } = value;
  const field = typeof fieldId === 'string' ? fields.get(fieldId) : undefined;
  if (!field || !matchesPlacementField(field, kind, optionValue) ||
      !integerBetween(page, 1, limits.pages) || !isContractArea(value)) return false;
  if (Object.hasOwn(value, 'row')) {
    if (!isRecord(row) || !exactKeys(row, ['groupId', 'index']) || !isId(row['groupId']) ||
        !groups.has(row['groupId']) || !integerBetween(row['index'], 1, limits.rows)) return false;
  }
  if (Object.hasOwn(value, 'visibleWhen') && !isRecord(value['visibleWhen'])) return false;
  const base = ['fieldId', 'kind', 'page', 'x', 'y', 'width', 'height'];
  const scope = ['row', 'visibleWhen'];
  return kind === 'checkbox' ? exactKeys(value, [...base, 'optionValue'], scope) :
    exactKeys(value, [...base, 'multiline', 'font'], scope) && typeof multiline === 'boolean' &&
    (field.kind !== 'multiline' || multiline) && isContractFont(font);
}

function orderedBounds(min: unknown, max: unknown): boolean {
  return typeof min !== 'number' || typeof max !== 'number' || min <= max;
}

function coversContractRows(placements: readonly ContractPlacement[], limit: number): boolean {
  const indices = new Set(placements.map(({ row }) => row?.index));
  return Array.from({ length: limit }, (_, index) => index + 1).every((index) => indices.has(index));
}

export function getConfigurationIssues(config: ContractTemplateConfiguration): ConfigurationIssue[] {
  const issues: ConfigurationIssue[] = [];
  if (!config.pages.length || !config.fields.length || !config.placements.length) issues.push({ code: 'empty' });
  const repeatPages = new Map((config.layout?.pages ?? []).flatMap(({ repeat }, index) =>
    repeat ? [[index + 1, repeat.capacity] as const] : []));
  for (const page of repeatPages.keys()) {
    if (!config.placements.some((placement) => placement.page === page && placement.row)) {
      issues.push({ code: 'empty-repeat-page', page });
    }
  }

  for (const field of config.fields) {
    const placements = config.placements.filter(({ fieldId }) => fieldId === field.id);
    const group = config.groups?.find(({ id }) => id === field.groupId);
    const repeated = new Map<number, ContractPlacement[]>();
    for (const placement of placements) {
      if (!placement.row || !repeatPages.has(placement.page)) continue;
      const slots = repeated.get(placement.page) ?? [];
      slots.push(placement);
      repeated.set(placement.page, slots);
    }
    const incompleteFixed = group && !repeated.size && !coversContractRows(placements, group.maxRows);
    const incompleteSlots = [...repeated].some(([page, slots]) => !coversContractRows(slots, repeatPages.get(page) ?? 0));
    if (!field.formOnly && (!placements.length || incompleteFixed || incompleteSlots)) {
      issues.push({ code: 'unmapped-field', fieldId: field.id });
    }
    if (field.kind !== 'select' || field.optionsFrom) continue;
    if (!field.options.length) issues.push({ code: 'empty-options', fieldId: field.id });
    const checks = placements.filter((item) => item.kind === 'checkbox');
    const pageScope = (page: number) => repeatPages.has(page) ? page : null;
    if (checks.some((check) => field.options.some(({ value }) => !checks.some((item) =>
      item.optionValue === value && item.row?.groupId === check.row?.groupId &&
      item.row?.index === check.row?.index && pageScope(item.page) === pageScope(check.page))))) {
      issues.push({ code: 'unmapped-option', fieldId: field.id });
    }
  }
  config.placements.forEach((area, placementIndex) => {
    if (!fitsContractPage(area, config.pages[area.page - 1])) {
      issues.push({ code: 'outside-page', fieldId: area.fieldId, placementIndex });
    }
  });
  return issues;
}

export function hasCompleteConfiguration(
  config: ContractTemplateConfiguration | null, pages: readonly ContractPage[],
): config is ContractTemplateConfiguration {
  return isContractConfiguration(config) && getConfigurationIssues(config).length === 0 &&
    config.pages.length === pages.length && config.pages.every((page, index) =>
      page.width === pages[index].width && page.height === pages[index].height);
}

export function equalJson(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (Array.isArray(left)) {
    return Array.isArray(right) && left.length === right.length &&
      left.every((value, index) => equalJson(value, right[index]));
  }
  if (!isRecord(left) || !isRecord(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length &&
    keys.every((key) => Object.hasOwn(right, key) && equalJson(left[key], right[key]));
}
