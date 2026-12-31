import {
  CONFIGURATION_LIMITS,
  CONTRACT_FIELD_ID,
  CONTRACT_NUMERIC_LIMIT,
} from '../../configs/client-contracts.config';
import { isContractValuesShape } from '../../domain/client-contracts/contract-values';
import type { ResolvedAgreementLine } from '../../types/contract-catalog-line';
import type {
  ContractValues,
  ContractValue,
} from '../../types/contract-template-configuration';
import { assertEdgeContract } from '../../utils/edge-contract';
import { exactKeys } from '../../utils/is-record';

function validScalar(value: ContractValue) {
  if (typeof value === 'number')
    return Number.isFinite(value) && Math.abs(value) <= CONTRACT_NUMERIC_LIMIT;
  if (typeof value === 'string')
    return !/\p{Cc}/u.test(value.replaceAll('\n', ''));
  return true;
}

export function readCatalogPrefill(
  value: unknown,
  path: string,
): ContractValues {
  assertEdgeContract(
    isContractValuesShape(value),
    path,
    'contract scalars or groups of unique rows',
  );
  const fields = new Set<string>();
  const groups = new Set<string>();
  for (const [key, entry] of Object.entries(value)) {
    assertEdgeContract(
      CONTRACT_FIELD_ID.test(key),
      path,
      'configuration identifiers',
    );
    if (typeof entry !== 'object' || entry === null) {
      assertEdgeContract(
        !fields.has(key) && validScalar(entry),
        path,
        'a distinct bound scalar',
      );
      fields.add(key);
      continue;
    }
    groups.add(key);
    const ids = entry.length ? Object.keys(entry[0].values) : [];
    assertEdgeContract(
      entry.length <= CONFIGURATION_LIMITS.rows &&
        (!entry.length || ids.length > 0) &&
        ids.every((id) => CONTRACT_FIELD_ID.test(id) && !fields.has(id)) &&
        entry.every(
          (row) =>
            exactKeys(row.values, ids) &&
            Object.values(row.values).every(validScalar),
        ),
      path,
      'consistent bound fields within each group',
    );
    ids.forEach((id) => fields.add(id));
  }
  assertEdgeContract(
    fields.size <= CONFIGURATION_LIMITS.fields &&
      groups.size <= CONFIGURATION_LIMITS.groups &&
      [...groups].every((key) => !fields.has(key)),
    path,
    'distinct field and group identifiers',
  );
  return value;
}

export function assertPrefillRows(
  prefill: ContractValues,
  lines: ResolvedAgreementLine[],
  path: string,
) {
  const grouped = new Map<string, ResolvedAgreementLine[]>();
  for (const [key, value] of Object.entries(prefill)) {
    if (Array.isArray(value)) grouped.set(key, []);
  }
  for (const line of lines) {
    if (line.kind === 'product') continue;
    const rows = line.groupId === null ? undefined : grouped.get(line.groupId);
    assertEdgeContract(
      rows !== undefined || (!grouped.size && line.groupId === null),
      path,
      'a placement for each bound add-on',
    );
    rows?.push(line);
  }
  for (const [key, expected] of grouped) {
    const rows = prefill[key];
    assertEdgeContract(
      typeof rows === 'object' &&
        rows !== null &&
        rows.length === expected.length &&
        rows.every((row, index) => row.id === expected[index].rowId),
      path,
      'the resolved row IDs in order',
    );
    // Binding IDs are not supplied. All rows must share an add-on selector.
    assertEdgeContract(
      !rows.length ||
        Object.keys(rows[0].values).some((id) =>
          rows.every((row, index) => row.values[id] === expected[index].itemId),
        ),
      path,
      'a common bound add-on identity',
    );
  }
}
