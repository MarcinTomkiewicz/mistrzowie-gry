import { CONFIGURATION_LIMITS } from '../../configs/client-contracts.config.ts';
import type {
  ContractField,
  ContractGroup,
  ContractPage,
  ContractPlacement,
  ContractScope,
} from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { hasContractPlacementCondition } from './contract-expression.ts';
import {
  contractPageRepeat,
  isContractLayout,
} from './contract-layout-validation.ts';
import { findContractOption } from './contract-scalar.ts';
import {
  integerBetween,
  isContractArea,
  isContractFont,
} from './contract-shape.ts';

/**
 * On a repeating page the row must belong to that page's group and fit its capacity.
 * On a fixed page the group's maximum row count applies.
 */
export function isContractPlacementList(
  value: unknown,
  fields: ContractScope['fields'],
  groups: ReadonlyMap<string, ContractGroup>,
  pages: ContractPage[],
  layout: unknown,
): value is ContractPlacement[] {
  if (
    !Array.isArray(value) ||
    value.length > CONFIGURATION_LIMITS.placements ||
    !value.every((item: unknown) => hasPdfPlacementShape(item, fields)) ||
    (layout !== undefined && !isContractLayout(layout, pages, groups, value))
  )
    return false;

  const seen = new Set<string>();
  for (const placement of value) {
    const { row, page } = placement;
    if (row) {
      const repeat = contractPageRepeat(layout, page);
      if (repeat && row.groupId !== repeat.groupId) return false;
      const limit = repeat?.capacity ?? groups.get(row.groupId)?.maxRows;
      if (limit === undefined || row.index > limit) return false;
    }
    if (!hasContractPlacementCondition(placement, fields)) return false;
    const key = pdfPlacementIdentityKey(placement);
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

export function matchesPlacementField(
  field: ContractField,
  kind: unknown,
  option: unknown,
): boolean {
  if (field.formOnly) return false;
  return kind === 'text'
    ? field.kind !== 'checkbox'
    : kind === 'checkbox' &&
        (field.kind === 'checkbox'
          ? option === null
          : findContractOption(field, option) !== undefined);
}

function hasPdfPlacementShape(
  value: unknown,
  fields: ContractScope['fields'],
): value is ContractPlacement {
  if (!isRecord(value)) return false;
  const { fieldId, page, kind, multiline, font, optionValue, row } = value;
  const field = typeof fieldId === 'string' && fields.get(fieldId);
  if (
    !field ||
    !matchesPlacementField(field, kind, optionValue) ||
    !integerBetween(page, 1, CONFIGURATION_LIMITS.pages) ||
    !isContractArea(value)
  )
    return false;

  if (Object.hasOwn(value, 'row')) {
    if (
      !isRecord(row) ||
      !exactKeys(row, ['groupId', 'index']) ||
      typeof row['groupId'] !== 'string' ||
      !integerBetween(row['index'], 1, CONFIGURATION_LIMITS.rows) ||
      (field.groupId !== undefined && field.groupId !== row['groupId'])
    )
      return false;
  } else if (field.groupId !== undefined) return false;

  if (Object.hasOwn(value, 'visibleWhen') && !isRecord(value['visibleWhen']))
    return false;
  const base = ['fieldId', 'kind', 'page', 'x', 'y', 'width', 'height'];
  const scope = ['row', 'visibleWhen'];
  return kind === 'checkbox'
    ? exactKeys(value, [...base, 'optionValue'], scope)
    : exactKeys(value, [...base, 'multiline', 'font'], scope) &&
        typeof multiline === 'boolean' &&
        (field.kind !== 'multiline' || multiline) &&
        isContractFont(font);
}

/** Compare geometry, row, condition and appearance independently of JSON property order. */
function pdfPlacementIdentityKey(placement: ContractPlacement): string {
  const { fieldId, page, x, y, width, height, row, visibleWhen } = placement;
  const appearance =
    placement.kind === 'text'
      ? [placement.multiline, placement.font.sizePt, placement.font.minSizePt]
      : placement.optionValue;
  return JSON.stringify([
    fieldId,
    page,
    x,
    y,
    width,
    height,
    row?.groupId,
    row?.index,
    visibleWhen?.fieldId,
    visibleWhen?.equals,
    placement.kind,
    appearance,
  ]);
}
