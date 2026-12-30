import {
  CONFIGURATION_LIMITS,
  CONTRACT_PDF_LIMITS,
} from '../../configs/client-contracts.config.ts';
import type {
  ContractArea,
  ContractFont,
  ContractPage,
} from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';

export function numberBetween(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

export function integerBetween(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return numberBetween(value, min, max) && Number.isInteger(value);
}

export function fitsContractPage(
  area: ContractArea,
  page: ContractPage | undefined,
): boolean {
  return (
    page !== undefined &&
    area.x >= 0 &&
    area.y >= 0 &&
    area.x + area.width <= page.width &&
    area.y + area.height <= page.height
  );
}

function hasContractPdfDimensions(value: Record<string, unknown>): boolean {
  const { minDimension, maxDimension } = CONTRACT_PDF_LIMITS;
  return (
    numberBetween(value['width'], minDimension, maxDimension) &&
    numberBetween(value['height'], minDimension, maxDimension)
  );
}

export function isContractPages(value: unknown): value is ContractPage[] {
  return (
    Array.isArray(value) &&
    value.length <= CONFIGURATION_LIMITS.pages &&
    value.every(
      (page: unknown) =>
        isRecord(page) &&
        exactKeys(page, ['width', 'height']) &&
        hasContractPdfDimensions(page),
    )
  );
}

export function isContractArea(
  value: Record<string, unknown>,
): value is Record<string, unknown> & ContractArea {
  const { maxDimension } = CONTRACT_PDF_LIMITS;
  return (
    numberBetween(value['x'], 0, maxDimension) &&
    numberBetween(value['y'], 0, maxDimension) &&
    hasContractPdfDimensions(value)
  );
}

export function isContractFont(value: unknown): value is ContractFont {
  const { minFont, maxFont } = CONTRACT_PDF_LIMITS;
  return (
    isRecord(value) &&
    exactKeys(value, ['family', 'sizePt', 'minSizePt']) &&
    value['family'] === 'regular' &&
    numberBetween(value['sizePt'], minFont, maxFont) &&
    numberBetween(value['minSizePt'], minFont, value['sizePt'])
  );
}
