import {
  CONTRACT_CATALOG_BINDING_KINDS,
  type ConfigurationIssue,
  type ContractField,
  type ContractPlacement,
  type ContractTemplateConfiguration,
} from '../../types/contract-template-configuration.ts';
import { fitsContractPage } from './contract-shape.ts';

export function getConfigurationIssues(
  config: ContractTemplateConfiguration,
): ConfigurationIssue[] {
  const { pages, fields, groups, layout, placements, catalogBindings } = config;
  const issues: ConfigurationIssue[] = [];
  if (!pages.length || !fields.length || !placements.length)
    issues.push({ code: 'empty' });

  const repeatPages = new Map<number, number>();
  layout?.pages?.forEach(({ repeat }, index) => {
    if (!repeat) return;
    const page = index + 1;
    repeatPages.set(page, repeat.capacity);
    if (!placements.some((item) => item.page === page && item.row)) {
      issues.push({ code: 'empty-repeat-page', page });
    }
  });

  const catalogSelectors = new Set<string>();
  for (const { fieldId, source } of catalogBindings ?? []) {
    if (CONTRACT_CATALOG_BINDING_KINDS[source] === 'dynamic_select')
      catalogSelectors.add(fieldId);
  }

  for (const field of fields) {
    const fieldId = field.id;
    const mapped = placements.filter((item) => item.fieldId === fieldId);
    const group = groups?.find(({ id }) => id === field.groupId);
    if (
      !field.formOnly &&
      !coversRequiredFieldRows(mapped, group?.maxRows, repeatPages)
    ) {
      issues.push({ code: 'unmapped-field', fieldId });
    }
    if (field.kind !== 'select' || field.optionsFrom) continue;
    if (!field.options.length && !catalogSelectors.has(fieldId))
      issues.push({ code: 'empty-options', fieldId });
    if (!coversAllCheckboxOptions(mapped, field.options, repeatPages)) {
      issues.push({ code: 'unmapped-option', fieldId });
    }
  }
  placements.forEach((area, placementIndex) => {
    if (!fitsContractPage(area, pages[area.page - 1])) {
      issues.push({
        code: 'outside-page',
        fieldId: area.fieldId,
        placementIndex,
      });
    }
  });
  return issues;
}

/**
 * A field using repeated rows must cover 1..capacity on each repeating page it uses.
 * Otherwise a grouped field must cover 1..maxRows across all fixed pages.
 */
function coversRequiredFieldRows(
  placements: readonly ContractPlacement[],
  maxRows: number | undefined,
  repeatPages: ReadonlyMap<number, number>,
): boolean {
  if (!placements.length) return false;
  const fixed = new Set<number>();
  const slots = new Map<number, Set<number>>();
  for (const { page, row } of placements) {
    if (!row) continue;
    if (!repeatPages.has(page)) {
      fixed.add(row.index);
      continue;
    }
    const indices = slots.get(page) ?? new Set<number>();
    indices.add(row.index);
    slots.set(page, indices);
  }
  if (!slots.size)
    return maxRows === undefined || coversRequiredRowIndices(fixed, maxRows);
  for (const [page, capacity] of repeatPages) {
    const indices = slots.get(page);
    if (indices && !coversRequiredRowIndices(indices, capacity)) return false;
  }
  return true;
}

function coversRequiredRowIndices(
  indices: ReadonlySet<number>,
  limit: number,
): boolean {
  for (let index = 1; index <= limit; index++) {
    if (!indices.has(index)) return false;
  }
  return true;
}

/**
 * Each row with checkbox mappings must represent every static option.
 * Fixed pages share a scope, while each repeating page has its own set of options.
 */
function coversAllCheckboxOptions(
  placements: readonly ContractPlacement[],
  options: ContractField['options'],
  repeatPages: ReadonlyMap<number, number>,
): boolean {
  const checks = placements.filter((item) => item.kind === 'checkbox');
  const repeatedPageScope = (page: number) =>
    repeatPages.has(page) ? page : null;
  return checks.every((check) =>
    options.every(({ value }) =>
      checks.some(
        (item) =>
          item.optionValue === value &&
          item.row?.groupId === check.row?.groupId &&
          item.row?.index === check.row?.index &&
          repeatedPageScope(item.page) === repeatedPageScope(check.page),
      ),
    ),
  );
}
