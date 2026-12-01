import type { PDFDocument, PDFPage } from 'pdf-lib';

import type { ContractPdfFieldError, ContractPdfFillErrorCode, EmbeddedFont } from '../../types/contract-pdf';
import type {
  ContractArea, ContractField, ContractPlacement, ContractTemplateConfiguration, ContractValue, ContractValues,
} from '../../types/contract-template-configuration';
import { isValidIsoDate } from '../../utils/date';
import { formatNumber } from '../../utils/number-format';
import { contractPdfPageArea } from './contract-pdf-geometry';
import { fitContractPdfText } from './contract-pdf-text';
import { findContractOption } from './contract-template-validation';

export function getRenderablePlacements({ placements }: ContractTemplateConfiguration, values: ContractValues) {
  return placements.flatMap((placement, placementIndex) => {
    const value = Object.hasOwn(values, placement.fieldId) ? values[placement.fieldId] : null;
    if (value === null || (typeof value === 'string' && !value.trim())) return [];
    if (placement.kind === 'checkbox' && value !== (placement.optionValue ?? true)) return [];
    return [{ placement, placementIndex, value }];
  });
}

export function drawContractPdf(
  pdf: PDFDocument,
  config: ContractTemplateConfiguration,
  placements: ReturnType<typeof getRenderablePlacements>,
  font: EmbeddedFont | null,
): ContractPdfFieldError[] {
  const fields = Object.fromEntries(config.fields.map((field) => [field.id, field]));
  const pages = pdf.getPages();
  const areas = pages.map(contractPdfPageArea);
  const errors: ContractPdfFieldError[] = [];
  for (const { placementIndex, placement, value } of placements) {
    const index = placement.page - 1;
    const code = drawPlacement(pages[index], areas[index], placement, fields[placement.fieldId], value, font);
    if (code !== undefined) errors.push({ fieldId: placement.fieldId, placementIndex, code });
  }
  return errors;
}

function drawPlacement(
  page: PDFPage,
  area: ContractArea,
  placement: ContractPlacement,
  field: ContractField,
  value: Exclude<ContractValue, null>,
  embedded: EmbeddedFont | null,
): ContractPdfFillErrorCode | undefined {
  const x = area.x + placement.x;
  const y = area.y + placement.y;
  if (placement.kind === 'checkbox') {
    drawCheck(page, x, y, placement.width, placement.height);
    return undefined;
  }

  const formatted = formatValue(field, value);
  if (formatted === null) return 'invalid-value';
  const text = formatted.replace(/\r\n?/g, '\n').normalize('NFC');
  if ((!placement.multiline && text.includes('\n')) || /[\p{Cc}\u2028\u2029]/u.test(text.replaceAll('\n', ''))) {
    return 'invalid-value';
  }
  if (!embedded) return 'invalid-font';
  for (const character of text) {
    const codePoint = character.codePointAt(0);
    if (character !== '\n' && (codePoint === undefined || !embedded.font.hasGlyphForCodePoint(codePoint))) {
      return 'unsupported-character';
    }
  }

  const layout = fitContractPdfText(text, placement, embedded.font);
  if (layout === null) return 'text-overflow';
  for (const line of layout.lines) {
    if (line.text) page.drawText(line.text, { x: x + line.x, y: y + line.y, size: layout.size, font: embedded.pdfFont });
  }
  return undefined;
}

function formatValue(field: ContractField, value: Exclude<ContractValue, null>): string | null {
  switch (field.kind) {
    case 'select': return findContractOption(field, value)?.label ?? null;
    case 'date': return isValidIsoDate(value) && value.length === 10 ? value.split('-').reverse().join('.') : null;
    case 'integer':
    case 'decimal': {
      const places = field.rules.decimalPlaces ?? 0;
      return typeof value === 'number' ? formatNumber(value, 'pl-PL', {
        minimumFractionDigits: places, maximumFractionDigits: places, useGrouping: false,
      }) : null;
    }
    default: return typeof value === 'string' ? value : null;
  }
}

function drawCheck(page: PDFPage, x: number, y: number, width: number, height: number): void {
  const size = Math.min(width, height);
  const left = x + (width - size) / 2;
  const bottom = y + (height - size) / 2;
  const corner = { x: left + size * 0.4, y: bottom + size * 0.25 };
  const thickness = size * 0.08;
  page.drawLine({ start: { x: left + size * 0.16, y: bottom + size * 0.48 }, end: corner, thickness });
  page.drawLine({ start: corner, end: { x: left + size * 0.84, y: bottom + size * 0.76 }, thickness });
}
