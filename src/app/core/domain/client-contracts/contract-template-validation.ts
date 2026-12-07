import {
  CONFIGURATION_LIMITS, CONTRACT_CALCULATION_LIMITS, CONTRACT_CONSTANT_SCALE, CONTRACT_FIELD_ID, CONTRACT_LABEL_LIMIT,
  CONTRACT_NUMERIC_LIMIT, CONTRACT_OPTION_VALUE, CONTRACT_PDF_LIMITS, CONTRACT_TEXT_LIMIT, MAX_CONTRACT_DECIMAL_PLACES,
} from '../../configs/client-contracts.config.ts';
import {
  CONTRACT_CALCULATION_OPERATORS, CONTRACT_FIELD_KINDS, type ConfigurationIssue, type ContractArea, type ContractCalculation,
  type ContractField, type ContractFieldKind, type ContractPage, type ContractPlacement, type ContractTemplateConfiguration,
} from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { toScaledBigInt, toScaledConstant } from './contract-decimal.ts';

export { exactKeys } from '../../utils/is-record.ts';

const CALCULATION_CONSTANT_LIMIT = BigInt(CONTRACT_NUMERIC_LIMIT) * CONTRACT_CONSTANT_SCALE;
const { minDimension, maxDimension, minFont, maxFont } = CONTRACT_PDF_LIMITS;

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

export function isContractConfiguration(value: unknown): value is ContractTemplateConfiguration {
  if (!isRecord(value) || !exactKeys(value, ['pages', 'fields', 'placements'])) return false;
  const { pages, fields, placements } = value;
  if (
    !isContractPages(pages) || !Array.isArray(fields) || fields.length > CONFIGURATION_LIMITS.fields ||
    !Array.isArray(placements) || placements.length > CONFIGURATION_LIMITS.placements
  ) return false;

  const earlier = new Map<string, ContractField>();
  for (const field of fields) {
    if (!isField(field, earlier) || earlier.has(field.id)) return false;
    earlier.set(field.id, field);
  }

  const areas = new Set<string>();
  for (const placement of placements) {
    if (!isPlacement(placement, earlier)) return false;
    const { fieldId, page, x, y, width, height } = placement;
    const appearance = placement.kind === 'text'
      ? ['text', placement.multiline, placement.font.sizePt, placement.font.minSizePt]
      : ['checkbox', placement.optionValue];
    const key = JSON.stringify([fieldId, page, x, y, width, height, appearance]);
    if (areas.has(key)) return false;
    areas.add(key);
  }

  return new TextEncoder().encode(JSON.stringify(value)).byteLength <= CONFIGURATION_LIMITS.bytes;
}

export function isContractPages(value: unknown): value is ContractPage[] {
  return Array.isArray(value) && value.length <= CONFIGURATION_LIMITS.pages &&
    value.every((page: unknown) => isRecord(page) && exactKeys(page, ['width', 'height']) &&
      numberBetween(page['width'], minDimension, maxDimension) && numberBetween(page['height'], minDimension, maxDimension));
}

export function fitsContractPage(area: ContractArea, page: ContractPage | undefined): boolean {
  return page !== undefined && area.x >= 0 && area.y >= 0 &&
    area.x + area.width <= page.width && area.y + area.height <= page.height;
}

export function getConfigurationIssues(config: ContractTemplateConfiguration): ConfigurationIssue[] {
  const issues: ConfigurationIssue[] = [];
  if (!config.pages.length || !config.fields.length || !config.placements.length) issues.push({ code: 'empty' });
  config.fields.forEach((field) => {
    const placements = config.placements.filter(({ fieldId }) => fieldId === field.id);
    if (!field.formOnly && !placements.length) issues.push({ code: 'unmapped-field', fieldId: field.id });
    if (field.kind !== 'select') return;
    if (!field.options.length) issues.push({ code: 'empty-options', fieldId: field.id });
    const checks = placements.filter((item) => item.kind === 'checkbox');
    if (checks.length && field.options.some(({ value }) => !checks.some((item) => item.optionValue === value))) {
      issues.push({ code: 'unmapped-option', fieldId: field.id });
    }
  });
  config.placements.forEach((area, placementIndex) => {
    if (!fitsContractPage(area, config.pages[area.page - 1])) {
      issues.push({ code: 'outside-page', fieldId: area.fieldId, placementIndex });
    }
  });
  return issues;
}

export function isTextFieldKind(kind: ContractFieldKind): boolean {
  return kind === 'text' || kind === 'multiline' || kind === 'email';
}

export function isNumericFieldKind(kind: ContractFieldKind | undefined): boolean {
  return kind === 'integer' || kind === 'decimal';
}

export function isContractCalculation(value: unknown, canReference: (fieldId: string) => boolean): value is ContractCalculation {
  let nodes = 0;
  function visit(node: unknown, depth: number): node is ContractCalculation {
    if (depth > CONTRACT_CALCULATION_LIMITS.depth || ++nodes > CONTRACT_CALCULATION_LIMITS.nodes || !isRecord(node)) return false;
    switch (node['kind']) {
      case 'field': {
        const id = node['fieldId'];
        return exactKeys(node, ['kind', 'fieldId']) && typeof id === 'string' && canReference(id);
      }
      case 'constant': {
        if (!exactKeys(node, ['kind', 'value'])) return false;
        const scaled = toScaledConstant(node['value']);
        return scaled !== null && scaled >= -CALCULATION_CONSTANT_LIMIT && scaled <= CALCULATION_CONSTANT_LIMIT;
      }
      case 'binary': {
        const { operator, left, right } = node;
        return exactKeys(node, ['kind', 'operator', 'left', 'right']) &&
          CONTRACT_CALCULATION_OPERATORS.some((item) => item === operator) && visit(left, depth + 1) && visit(right, depth + 1) &&
          !(operator === '/' && right.kind === 'constant' && toScaledConstant(right.value) === 0n);
      }
      default: return false;
    }
  }
  return visit(value, 1);
}

function isField(value: unknown, earlier: ReadonlyMap<string, ContractField>): value is ContractField {
  if (!isRecord(value)) return false;
  const keys = ['id', 'label', 'kind', 'required', 'options', 'visibleWhen', 'rules'];
  const hasFormOnly = Object.hasOwn(value, 'formOnly');
  if (!exactKeys(value, hasFormOnly ? [...keys, 'formOnly'] : keys) ||
      (hasFormOnly && typeof value['formOnly'] !== 'boolean')) return false;
  const { id, label, kind, required, options, visibleWhen, rules } = value;
  return typeof id === 'string' && CONTRACT_FIELD_ID.test(id) && isContractLabel(label) && isKind(kind) &&
    typeof required === 'boolean' && isOptions(options, kind) && isVisibility(visibleWhen, earlier) && isRules(rules, kind, earlier);
}

function isKind(value: unknown): value is ContractFieldKind {
  return CONTRACT_FIELD_KINDS.some((kind) => kind === value);
}

function isOptions(value: unknown, kind: ContractFieldKind): boolean {
  if (!Array.isArray(value) || value.length > CONFIGURATION_LIMITS.options) return false;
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

function isVisibility(value: unknown, earlier: ReadonlyMap<string, ContractField>): boolean {
  if (value === null) return true;
  if (!isRecord(value) || !exactKeys(value, ['fieldId', 'equals']) || typeof value['fieldId'] !== 'string') return false;
  return matchesVisibilityValue(earlier.get(value['fieldId']), value['equals']);
}

export function matchesVisibilityValue(field: ContractField | undefined, value: unknown): boolean {
  return field?.kind === 'checkbox' ? typeof value === 'boolean' : findContractOption(field, value) !== undefined;
}

export function findContractOption(field: ContractField | undefined, value: unknown) {
  return field?.kind === 'select' ? field.options.find((option) => option.value === value) : undefined;
}

export function matchesPlacementField(field: ContractField, kind: unknown, option: unknown): boolean {
  if (field.formOnly) return false;
  return kind === 'text' ? field.kind !== 'checkbox' :
    kind === 'checkbox' && (field.kind === 'checkbox' ? option === null : findContractOption(field, option) !== undefined);
}

function isRules(value: unknown, kind: ContractFieldKind, earlier: ReadonlyMap<string, ContractField>): boolean {
  if (!isRecord(value)) return false;
  if (isTextFieldKind(kind)) {
    const { minLength, maxLength } = value;
    return onlyKeys(value, ['minLength', 'maxLength']) &&
      (!Object.hasOwn(value, 'minLength') || integerBetween(minLength, 0, CONTRACT_TEXT_LIMIT)) &&
      (!Object.hasOwn(value, 'maxLength') || integerBetween(maxLength, 1, CONTRACT_TEXT_LIMIT)) &&
      orderedBounds(minLength, maxLength);
  }
  if (!isNumericFieldKind(kind)) return Object.keys(value).length === 0;

  const { min, max, decimalPlaces, calculation } = value;
  if (kind === 'integer' ? !onlyKeys(value, ['min', 'max', 'calculation']) :
    !onlyKeys(value, ['min', 'max', 'decimalPlaces', 'calculation']) ||
    !integerBetween(decimalPlaces, 0, MAX_CONTRACT_DECIMAL_PLACES)) return false;
  if (Object.hasOwn(value, 'calculation') && !isContractCalculation(calculation, (id) => isNumericFieldKind(earlier.get(id)?.kind))) {
    return false;
  }
  const places = typeof decimalPlaces === 'number' ? decimalPlaces : 0;
  return orderedBounds(min, max) && ['min', 'max'].every((key) =>
    !Object.hasOwn(value, key) ||
    (numberBetween(value[key], -CONTRACT_NUMERIC_LIMIT, CONTRACT_NUMERIC_LIMIT) && toScaledBigInt(value[key], places) !== null));
}

function isPlacement(value: unknown, fields: ReadonlyMap<string, ContractField>): value is ContractPlacement {
  if (!isRecord(value)) return false;
  const { fieldId, page, x, y, width, height, kind, multiline, font, optionValue } = value;
  const field = typeof fieldId === 'string' ? fields.get(fieldId) : undefined;
  if (!field || !matchesPlacementField(field, kind, optionValue) || !integerBetween(page, 1, CONFIGURATION_LIMITS.pages) ||
      !numberBetween(x, 0, maxDimension) || !numberBetween(y, 0, maxDimension) ||
      !numberBetween(width, minDimension, maxDimension) || !numberBetween(height, minDimension, maxDimension)) return false;
  const base = ['fieldId', 'kind', 'page', 'x', 'y', 'width', 'height'];
  if (kind === 'checkbox') return exactKeys(value, [...base, 'optionValue']);
  return exactKeys(value, [...base, 'multiline', 'font']) && typeof multiline === 'boolean' &&
    (field.kind !== 'multiline' || multiline) &&
    isRecord(font) && exactKeys(font, ['family', 'sizePt', 'minSizePt']) && font['family'] === 'regular' &&
    numberBetween(font['sizePt'], minFont, maxFont) && numberBetween(font['minSizePt'], minFont, font['sizePt']);
}

function onlyKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function numberBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function integerBetween(value: unknown, min: number, max: number): value is number {
  return numberBetween(value, min, max) && Number.isInteger(value);
}

function orderedBounds(min: unknown, max: unknown): boolean {
  return typeof min !== 'number' || typeof max !== 'number' || min <= max;
}

export function hasCompleteConfiguration(
  config: ContractTemplateConfiguration | null, pages: readonly ContractPage[],
): config is ContractTemplateConfiguration {
  return config !== null && getConfigurationIssues(config).length === 0 &&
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
