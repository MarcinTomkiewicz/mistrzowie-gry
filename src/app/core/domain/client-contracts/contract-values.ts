import { CONFIGURATION_LIMITS, CONTRACT_NUMERIC_LIMIT, CONTRACT_TEXT_LIMIT } from '../../configs/client-contracts.config.ts';
import { isValidIsoDate } from '../../utils/date.ts';
import type {
  ContractCalculation, ContractField, ContractFieldOption, ContractFieldValueError, ContractGroup, ContractGroupValueError, ContractRow,
  ContractTemplateConfiguration, ContractValue, ContractValueIssue, ContractValues, ResolvedContractGroup,
  ResolvedContractRow, ResolvedContractScope, ResolvedContractValues,
} from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { normalizeText } from '../../utils/normalize-text.ts';
import { isValidTime } from '../../utils/time-format.ts';
import { evaluateContractCalculation } from './contract-calculation.ts';
import { contractScalarError, isTextFieldKind } from './contract-scalar.ts';

type Reference = Extract<ContractCalculation, { kind: 'field' | 'lookup' | 'rowNumber' }>;
type RawValues = Readonly<Record<string, unknown>>;
const rowUuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;

export function initialContractFieldValue(field: ContractField): ContractValue {
  return field.defaultValue ?? (field.kind === 'checkbox' ? false : null);
}

export function resolveContractValues(configuration: ContractTemplateConfiguration, input: RawValues, contractNumber: string): ResolvedContractValues {
  const global = emptyScope();
  const groups = new Map<string, ResolvedContractGroup>();
  const groupsById = new Map(configuration.groups?.map((group) => [group.id, group]));
  const fields = new Map(configuration.fields.map((field) => [field.id, field]));
  const groupFields = new Map<string, ContractField[]>();
  for (const field of configuration.fields) {
    if (field.groupId === undefined) continue;
    const siblings = groupFields.get(field.groupId) ?? [];
    siblings.push(field);
    groupFields.set(field.groupId, siblings);
  }

  function resolveField(field: ContractField, raw: RawValues, scope: ResolvedContractScope, ordinal?: number): void {
    const currentScope = (id: string) => fields.get(id)?.groupId === undefined ? global : scope;
    if (field.visibleWhen && currentScope(field.visibleWhen.fieldId).values.get(field.visibleWhen.fieldId) !== field.visibleWhen.equals) return;
    scope.visible.push(field);
    if (field.id === configuration.contractNumberFieldId) {
      scope.values.set(field.id, contractNumber);
      return;
    }
    if (!field.rules.calculation) {
      resolveManualValue(field, raw, scope, groups);
      return;
    }

    const readField = (id: string, row?: ResolvedContractRow) => {
      const source = fields.get(id)?.groupId === undefined ? global : row ?? scope;
      const error = source.errors.get(id);
      return { field: fields.get(id), value: error ? null : source.values.get(id) ?? null,
        options: source.options.get(id), invalid: isInvalidSource(error) };
    };
    const read = (node: Reference) => {
      if (node.kind === 'field') return readField(node.fieldId);
      const selectId = node.selectId;
      if (selectId === undefined) return { value: ordinal ?? null };
      const source = fields.get(selectId)?.optionsFrom;
      const selectedId = global.values.get(selectId);
      const group = source && groups.get(source.groupId);
      const row = group?.error === null ? group.rows.find(({ id }) => id === selectedId) : undefined;
      const invalid = global.errors.get(selectId) === 'invalid';
      if (node.kind === 'rowNumber') return { value: row?.ordinal ?? null, invalid };
      if (!row) return { value: null, invalid };
      return readField(node.fieldId, row);
    };
    const result = evaluateContractCalculation(field, field.rules.calculation, { read, field: readField, groups });
    const error = result.error ?? contractScalarError(field, result.value);
    if (error === 'required' && result.value === false) {
      scope.values.set(field.id, false);
      scope.errors.set(field.id, 'calculation-condition-failed');
      return;
    }
    scope.values.set(field.id, error ? null : result.value);
    if (error) scope.errors.set(field.id, error === 'required' ? 'calculation-unavailable' : error);
  }

  for (const field of configuration.fields) {
    if (field.groupId === undefined) {
      resolveField(field, input, global);
      continue;
    }
    const group = groupsById.get(field.groupId);
    if (!group || groups.has(group.id)) continue;
    const entry = Object.hasOwn(input, group.id) ? input[group.id] : [];
    const validated = readRows(entry, group);
    if (typeof validated === 'string') {
      groups.set(group.id, { error: validated });
      continue;
    }
    const members = groupFields.get(group.id) ?? [];
    const hasManualFields = members.some(({ rules }) => !rules.calculation);
    const rows = validated.map(({ id, values }, index): ResolvedContractRow => {
      const row = emptyScope();
      const ordinal = index + 1;
      for (const member of members) resolveField(member, values, row, ordinal);
      const complete = row.errors.size === 0 && row.visible.some(({ id, rules, defaultValue }) => {
        if (hasManualFields && rules.calculation) return false;
        const value = row.values.get(id);
        return value !== undefined && value !== null && value !== '' && (value !== false || defaultValue === false);
      });
      return { ...row, id, ordinal, complete };
    });
    groups.set(group.id, { rows, error: null });
  }

  const issues = fieldIssues(global);
  for (const [groupId, group] of groups) {
    if (group.error !== null) issues.push({ kind: 'group', groupId, code: group.error });
    else for (const row of group.rows) {
      issues.push(...fieldIssues(row, row.ordinal));
      if (!row.complete && !row.errors.size) {
        issues.push({ kind: 'group', groupId, code: 'incomplete-row', ordinal: row.ordinal });
      }
    }
  }
  return { ...global, groups, issues };
}

function isInvalidSource(error: ContractFieldValueError | undefined): boolean {
  return error !== undefined && error !== 'required' && error !== 'calculation-unavailable';
}

function resolveManualValue(
  field: ContractField, raw: RawValues, scope: ResolvedContractScope, groups: ReadonlyMap<string, ResolvedContractGroup>,
): void {
  const from = field.optionsFrom;
  const options = from ? dynamicOptions(groups.get(from.groupId), from.labelFieldId) : field.options;
  if (from) scope.options.set(field.id, options);

  const entry = Object.hasOwn(raw, field.id) ? raw[field.id] : initialContractFieldValue(field);
  if (!isStoredScalar(field, entry) || (from && entry !== null && (typeof entry !== 'string' || !rowUuid.test(entry)))) {
    scope.errors.set(field.id, typeof entry === 'string' && [...entry].length > CONTRACT_TEXT_LIMIT ? 'text-too-long' : 'invalid');
    return;
  }
  // An otherwise valid row ID can disappear as the administrator edits or removes its row.
  const value = from && !options.some((option) => option.value === entry) ? null : entry;
  scope.values.set(field.id, isTextFieldKind(field.kind) && typeof value === 'string' ? normalizeText(value) : value);
  const error = contractScalarError(field, value, options);
  if (error) scope.errors.set(field.id, error);
}

function dynamicOptions(group: ResolvedContractGroup | undefined, labelFieldId: string): ContractFieldOption[] {
  return group?.error === null ? group.rows.flatMap(({ id, ordinal, values, complete }) => {
    const label = values.get(labelFieldId);
    return complete && typeof label === 'string' && label ? [{ value: id, label: `${ordinal} - ${label}` }] : [];
  }) : [];
}

function isContractRow(value: unknown): value is ContractRow {
  return isRecord(value) && exactKeys(value, ['id', 'values']) && typeof value['id'] === 'string' &&
    rowUuid.test(value['id']) && isRecord(value['values']) && Object.values(value['values']).every(isScalar);
}

export function isContractValuesShape(value: unknown): value is ContractValues {
  return contractValuesError(value) === null;
}

export function contractValuesError(value: unknown): 'invalidContractValues' | 'contractValuesTooLarge' | null {
  if (!isRecord(value)) return 'invalidContractValues';
  for (const item of Object.values(value)) {
    if (isScalar(item)) continue;
    const rows = readRows(item);
    if (typeof rows === 'string' || rows.some(({ id }) => id !== id.toLowerCase())) return 'invalidContractValues';
  }
  return jsonbByteLength(value) > CONFIGURATION_LIMITS.bytes ? 'contractValuesTooLarge' : null;
}

function jsonbByteLength(values: RawValues): number {
  // jsonb::text inserts a space after each structural colon and comma.
  let extra = 0;
  const json = JSON.stringify(values, (_key, value: unknown) => {
    if (Array.isArray(value)) extra += Math.max(0, value.length - 1);
    else if (isRecord(value)) extra += Math.max(0, 2 * Object.keys(value).length - 1);
    else if (typeof value === 'number') extra += decimalExpansion(value);
    return value;
  });
  return new TextEncoder().encode(json).byteLength + extra;
}

function decimalExpansion(value: number): number {
  // jsonb prints numeric in decimal notation. The sign has the same length in both formats.
  const text = String(Math.abs(value));
  const [mantissa, exponent] = text.split('e');
  if (exponent === undefined) return 0;
  const power = Number(exponent);
  const digits = mantissa.includes('.') ? mantissa.length - 1 : mantissa.length;
  const length = power < 0 ? 1 - power + digits : power + 1;
  return length - text.length;
}

function validRowCount(count: number, group: ContractGroup): boolean {
  return count >= group.minRows && count <= group.maxRows;
}

function readRows(value: unknown, group?: ContractGroup): ContractRow[] | ContractGroupValueError {
  if (!Array.isArray(value)) return 'invalid-group';
  if (group && !validRowCount(value.length, group)) return 'row-count';
  if (!value.every(isContractRow)) return 'invalid-row';
  const ids = new Set(value.map(({ id }) => id.toLowerCase()));
  return ids.size === value.length ? value : 'duplicate-row';
}

export function isContractValues(value: unknown, configuration: ContractTemplateConfiguration): value is ContractValues {
  return isContractValuesShape(value) && matchesContractValues(value, configuration);
}

export function matchesContractValues(value: ContractValues, configuration: ContractTemplateConfiguration): boolean {
  const { fields, groups = [], contractNumberFieldId } = configuration;
  const manual = fields.filter((field) => !field.rules.calculation && field.id !== contractNumberFieldId);
  const root = manual.filter((field) => field.groupId === undefined);
  if (!exactKeys(value, [...root.map(({ id }) => id), ...groups.map(({ id }) => id)]) ||
    !root.every((field) => isStoredScalar(field, value[field.id]))) return false;
  for (const group of groups) {
    const rows = value[group.id];
    if (isScalar(rows) || !validRowCount(rows.length, group)) return false;
    const members = manual.filter((field) => field.groupId === group.id);
    const keys = members.map(({ id }) => id);
    if (!rows.every(({ values }) => exactKeys(values, keys) &&
      members.every((field) => isStoredScalar(field, values[field.id])))) return false;
  }
  return true;
}

export function isStoredScalar(field: ContractField, value: unknown): value is ContractValue {
  if (value === null) return true;
  switch (field.kind) {
    case 'integer':
    case 'decimal': return typeof value === 'number' && Math.abs(value) <= CONTRACT_NUMERIC_LIMIT &&
      (field.kind === 'decimal' || Number.isInteger(value));
    case 'date': return isValidIsoDate(value);
    case 'time': return isValidTime(value);
    case 'checkbox': return typeof value === 'boolean';
    default: return typeof value === 'string' && [...value].length <= CONTRACT_TEXT_LIMIT;
  }
}

function isScalar(entry: unknown): entry is ContractValue {
  return entry === null || typeof entry === 'string' || typeof entry === 'boolean' || typeof entry === 'number';
}

function fieldIssues({ errors }: ResolvedContractScope, ordinal?: number): ContractValueIssue[] {
  return Array.from(errors, ([fieldId, code]) => ({ kind: 'field', fieldId, code, ordinal }));
}

export function contractSubmission(values: ResolvedContractValues): ContractValues {
  const rows = [...values.groups].flatMap(([groupId, group]): [string, ContractRow[]][] => group.error !== null ? [] : [[
    groupId, group.rows.map(({ id, values }) => ({ id, values: Object.fromEntries(values) })),
  ]]);
  return { ...Object.fromEntries(values.values), ...Object.fromEntries(rows) };
}

function emptyScope(): ResolvedContractScope {
  return { visible: [], values: new Map(), errors: new Map(), options: new Map() };
}
