import { CONFIGURATION_LIMITS, CONTRACT_FIELD_ID, CONTRACT_PDF_LIMITS } from '../../configs/client-contracts.config.ts';
import type {
  ContractArea, ContractGroup, ContractLayout, ContractPage, ContractPlacement,
} from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { fitsContractPage, integerBetween, isContractArea, isContractFont, numberBetween } from './contract-shape.ts';

export function contractRepeatGroups(layout: ContractLayout | undefined): ReadonlyMap<string, string> {
  return new Map(layout?.pages.flatMap(({ blocks }) => blocks.flatMap((block) =>
    block.kind === 'repeat' ? [[block.id, block.groupId] as const] : [])));
}

export function isContractLayout(
  value: unknown, pages: ContractPage[], groups: ReadonlyMap<string, ContractGroup>, placements: ContractPlacement[],
): value is ContractLayout {
  if (!isRecord(value) || !exactKeys(value, ['maxOutputPages', 'pages']) ||
      !integerBetween(value['maxOutputPages'], Math.max(1, pages.length), CONFIGURATION_LIMITS.outputPages) ||
      !Array.isArray(value['pages']) || value['pages'].length !== pages.length) return false;
  const ids = new Set<string>();
  return value['pages'].every((frame: unknown, index: number) =>
    isFrame(frame, pages[index], groups, placements.filter(({ page }) => page === index + 1), ids)) &&
    placements.every((placement) => fitsContractPage(placement, pages[placement.page - 1]));
}

function isFrame(
  frame: unknown, page: ContractPage, groups: ReadonlyMap<string, ContractGroup>,
  placements: ContractPlacement[], ids: Set<string>,
): boolean {
  if (!isRecord(frame) || !exactKeys(frame, ['bodyBottom', 'bodyTop', 'pageNumber', 'blocks'])) return false;
  const { bodyBottom, bodyTop, pageNumber, blocks } = frame;
  if (!numberBetween(bodyBottom, 0, page.height) || !numberBetween(bodyTop, bodyBottom, page.height) ||
      bodyTop === bodyBottom || !isPageNumber(pageNumber, page, bodyBottom, bodyTop) ||
      !Array.isArray(blocks) || !blocks.length) return false;

  const covered = new Set<ContractPlacement>();
  let top = bodyTop;
  for (const block of blocks) {
    if (!isRecord(block)) return false;
    const { id, kind, bottom, breakBefore } = block;
    if (typeof id !== 'string' || !CONTRACT_FIELD_ID.test(id) || ids.has(id) || ids.size >= CONFIGURATION_LIMITS.blocks ||
        typeof breakBefore !== 'boolean' || !numberBetween(bottom, bodyBottom, top) || bottom === top) return false;
    ids.add(id);
    const base = ['id', 'kind', 'bottom', 'breakBefore'];
    if (kind === 'static') {
      if (!exactKeys(block, base)) return false;
      for (const placement of placements) {
        if (placement.regionId === undefined && insideBand(placement, bottom, top)) covered.add(placement);
      }
    } else {
      if (kind !== 'repeat' || !exactKeys(block, [
        ...base, 'groupId', 'x', 'columns', 'headerHeight', 'rowHeight', 'minPrintedRows',
      ])) return false;
      if (!validateRepeat(block, page, groups, top, bottom, placements.filter(({ regionId }) => regionId === id))) return false;
      for (const placement of placements) if (placement.regionId === id) covered.add(placement);
    }
    top = bottom;
  }
  return top === bodyBottom && covered.size === placements.length;
}

function validateRepeat(
  block: Record<string, unknown>, page: ContractPage, groups: ReadonlyMap<string, ContractGroup>,
  top: number, bottom: number, placements: ContractPlacement[],
): boolean {
  const { groupId, x, columns, headerHeight, rowHeight, minPrintedRows } = block;
  const group = typeof groupId === 'string' ? groups.get(groupId) : undefined;
  const min = CONTRACT_PDF_LIMITS.minDimension;
  if (!group || !numberBetween(x, 0, page.width) || !Array.isArray(columns) || !columns.length ||
      columns.length > CONFIGURATION_LIMITS.columns || !numberBetween(headerHeight, 0, top - bottom) ||
      !numberBetween(rowHeight, min, top - bottom - headerHeight) ||
      !integerBetween(minPrintedRows, 0, group.maxRows)) return false;

  let left = x;
  const cells: ContractArea[] = [];
  for (const width of columns) {
    if (!numberBetween(width, min, page.width - left)) return false;
    cells.push({ x: left, y: top - headerHeight - rowHeight, width, height: rowHeight });
    left += width;
  }
  return placements.every((placement) => cells.some((cell) =>
    placement.x >= cell.x && placement.x + placement.width <= cell.x + cell.width &&
    insideBand(placement, cell.y, cell.y + cell.height)));
}

function isPageNumber(value: unknown, page: ContractPage, bottom: number, top: number): boolean {
  return value === null || (isRecord(value) && exactKeys(value, ['x', 'y', 'width', 'height', 'font', 'color', 'align']) &&
    isContractArea(value) && fitsContractPage(value, page) && (value.y >= top || value.y + value.height <= bottom) &&
    isContractFont(value['font']) && typeof value['color'] === 'string' && /^#[\da-f]{6}$/iu.test(value['color']) &&
    ['left', 'center', 'right'].some((align) => align === value['align']));
}

function insideBand(area: ContractArea, bottom: number, top: number): boolean {
  return area.y >= bottom && area.y + area.height <= top;
}
