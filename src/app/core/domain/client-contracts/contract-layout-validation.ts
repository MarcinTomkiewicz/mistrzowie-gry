import { CONFIGURATION_LIMITS } from '../../configs/client-contracts.config.ts';
import type {
  ContractArea, ContractGroup, ContractLayout, ContractPage, ContractPageNumber, ContractPlacement,
} from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { fitsContractPage, integerBetween, isContractArea, isContractFont } from './contract-shape.ts';

export function contractPageRepeat(layout: ContractLayout | undefined, sourcePage: number) {
  return layout?.pages[sourcePage - 1]?.repeat ?? null;
}

export function isContractLayout(
  value: unknown, pages: ContractPage[], groups: ReadonlyMap<string, ContractGroup>, placements: ContractPlacement[],
): value is ContractLayout {
  if (!isRecord(value) || !exactKeys(value, ['maxOutputPages', 'pages']) ||
      !integerBetween(value['maxOutputPages'], pages.length, CONFIGURATION_LIMITS.outputPages) ||
      !Array.isArray(value['pages']) || value['pages'].length !== pages.length ||
      placements.some((placement) => !fitsContractPage(placement, pages[placement.page - 1]))) return false;

  const repeatedGroups = new Set<string>();
  let ordinaryPages = 0;
  let maxCopies = 0;
  for (const [index, frame] of value['pages'].entries()) {
    if (!isRecord(frame) || !exactKeys(frame, ['repeat', 'pageNumber'])) return false;
    const { repeat, pageNumber } = frame;
    const sourcePlacements = placements.filter(({ page }) => page === index + 1);
    if (pageNumber !== null && (!isPageNumber(pageNumber, pages[index]) ||
        sourcePlacements.some((placement) => overlaps(placement, pageNumber)))) return false;
    if (repeat === null) {
      ordinaryPages++;
      continue;
    }
    if (!isRecord(repeat) || !exactKeys(repeat, ['groupId', 'capacity']) ||
        typeof repeat['groupId'] !== 'string' || repeatedGroups.has(repeat['groupId']) ||
        !integerBetween(repeat['capacity'], 1, CONFIGURATION_LIMITS.rows)) return false;
    const group = groups.get(repeat['groupId']);
    if (!group || hasOverlappingSlots(sourcePlacements)) return false;
    repeatedGroups.add(group.id);
    maxCopies += Math.ceil(group.maxRows / repeat['capacity']);
  }
  return ordinaryPages > 0 && ordinaryPages + maxCopies <= value['maxOutputPages'];
}

function isPageNumber(value: unknown, page: ContractPage): value is ContractPageNumber {
  return isRecord(value) && exactKeys(value, ['x', 'y', 'width', 'height', 'font', 'color', 'align']) &&
    isContractArea(value) && fitsContractPage(value, page) && isContractFont(value['font']) &&
    typeof value['color'] === 'string' && /^#[\da-f]{6}$/iu.test(value['color']) &&
    ['left', 'center', 'right'].some((align) => align === value['align']);
}

function hasOverlappingSlots(placements: readonly ContractPlacement[]): boolean {
  for (const [index, placement] of placements.entries()) {
    for (let otherIndex = index + 1; otherIndex < placements.length; otherIndex++) {
      const other = placements[otherIndex];
      if (placement.row?.index !== other.row?.index && overlaps(placement, other)) return true;
    }
  }
  return false;
}

function overlaps(a: ContractArea, b: ContractArea): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width &&
    a.y < b.y + b.height && b.y < a.y + a.height;
}
