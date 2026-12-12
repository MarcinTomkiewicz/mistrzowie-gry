import type {
  ContractCalculation, ContractField, ContractFieldOption, ContractFieldValueError, ContractGroup, ContractGroupValueError, ContractRow,
  ContractTemplateConfiguration, ContractValue, ContractValueIssue, ContractValues, ResolvedContractGroup,
  ResolvedContractRow, ResolvedContractScope, ResolvedContractValues,
} from '../../types/contract-template-configuration';
import { exactKeys, isRecord } from '../../utils/is-record';
import { normalizeText } from '../../utils/normalize-text';
import { evaluateContractCalculation } from './contract-calculation';
import { contractScalarError, isTextFieldKind } from './contract-scalar';

type Reference = Extract<ContractCalculation, { kind: 'field' | 'lookup' | 'rowNumber' }>;
type RawValues = Readonly<Record<string, unknown>>;
type RawRow = { id: string; values: RawValues };
const rowUuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;

export function initialContractFieldValue(field: ContractField): ContractValue {
  return field.defaultValue ?? (field.kind === 'checkbox' ? false : null);
}

export function resolveContractValues(configuration: ContractTemplateConfiguration, input: RawValues): ResolvedContractValues {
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
  if (!isScalar(entry) || (from && entry !== null && (typeof entry !== 'string' || !rowUuid.test(entry)))) {
    scope.errors.set(field.id, 'invalid');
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

function readRows(value: unknown, group: ContractGroup): RawRow[] | ContractGroupValueError {
  if (!Array.isArray(value)) return 'invalid-group';
  if (value.length < group.minRows || value.length > group.maxRows) return 'row-count';
  const rows: RawRow[] = [];
  const ids = new Set<string>();
  for (const entry of value) {
    if (!isRecord(entry) || !exactKeys(entry, ['id', 'values']) || typeof entry['id'] !== 'string' ||
        !rowUuid.test(entry['id']) || !isRecord(entry['values'])) return 'invalid-row';
    const id = entry['id'];
    const key = id.toLowerCase();
    if (ids.has(key)) return 'duplicate-row';
    ids.add(key);
    rows.push({ id, values: entry['values'] });
  }
  return rows;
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
