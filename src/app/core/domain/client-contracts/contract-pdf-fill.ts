import type { PDFDocument, PDFPage } from 'pdf-lib';

import type { ContractPdfFieldError, ContractPdfFillErrorCode, EmbeddedFont, VerifiedContractTemplate } from '../../types/contract-pdf';
import type {
  ContractArea, ContractPlacement, ContractTemplateConfiguration, ContractValues, ResolvedContractValues,
} from '../../types/contract-template-configuration';
import { contractPdfPageArea } from './contract-pdf-geometry';
import { fitContractPdfText } from './contract-pdf-text';
import { supportsContractGeneration } from './contract-runtime-support';
import { hasCompleteConfiguration } from './contract-template-validation';
import { formatContractValue } from './contract-value-format';
import { resolveContractValues } from './contract-values';

export function prepareContractPdf(snapshot: VerifiedContractTemplate, values: ContractValues) {
  const config = snapshot.revision.configuration;
  if (!hasCompleteConfiguration(config, snapshot.pages) || !supportsContractGeneration(config)) {
    throw new Error('The PDF configuration cannot be rendered.');
  }
  const resolved = resolveContractValues(config, values);
  return resolved.issues.length ? { status: 'invalid-values', issues: resolved.issues } as const :
    { status: 'ready', placements: getRenderablePlacements(config, resolved) } as const;
}

function getRenderablePlacements(config: ContractTemplateConfiguration, resolved: ResolvedContractValues) {
  const fields = new Map(config.fields.map((field) => [field.id, field]));
  return config.placements.flatMap((placement, placementIndex) => {
    const field = fields.get(placement.fieldId);
    if (!field) return [];
    const group = placement.row ? resolved.groups.get(placement.row.groupId) : undefined;
    const scope = placement.row ? (group?.error === null ? group.rows[placement.row.index - 1] : undefined) : resolved;
    if (!scope) return [];
    const condition = placement.visibleWhen;
    if (condition) {
      const conditionScope = fields.get(condition.fieldId)?.groupId === undefined ? resolved : scope;
      if (conditionScope.errors.has(condition.fieldId) ||
          conditionScope.values.get(condition.fieldId) !== condition.equals) return [];
    }
    const fieldScope = field.groupId === undefined ? resolved : scope;
    const value = fieldScope.values.get(field.id);
    if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) return [];
    if (placement.kind === 'checkbox' && value !== (placement.optionValue ?? true)) return [];
    const text = placement.kind === 'text' ? formatContractValue(field, value, fieldScope.options.get(field.id)) : null;
    return [{ placement, placementIndex, text }];
  });
}

export function drawContractPdf(
  pdf: PDFDocument,
  placements: ReturnType<typeof getRenderablePlacements>,
  font: EmbeddedFont | null,
): ContractPdfFieldError[] {
  const pages = pdf.getPages();
  const areas = pages.map(contractPdfPageArea);
  const errors: ContractPdfFieldError[] = [];
  for (const { placementIndex, placement, text } of placements) {
    const index = placement.page - 1;
    const code = drawPlacement(pages[index], areas[index], placement, text, font);
    if (code !== undefined) errors.push({ fieldId: placement.fieldId, placementIndex, code });
  }
  return errors;
}

function drawPlacement(
  page: PDFPage,
  area: ContractArea,
  placement: ContractPlacement,
  formatted: string | null,
  embedded: EmbeddedFont | null,
): ContractPdfFillErrorCode | undefined {
  const x = area.x + placement.x;
  const y = area.y + placement.y;
  if (placement.kind === 'checkbox') {
    drawCheck(page, x, y, placement.width, placement.height);
    return undefined;
  }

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

function drawCheck(page: PDFPage, x: number, y: number, width: number, height: number): void {
  const size = Math.min(width, height);
  const left = x + (width - size) / 2;
  const bottom = y + (height - size) / 2;
  const corner = { x: left + size * 0.4, y: bottom + size * 0.25 };
  const thickness = size * 0.08;
  page.drawLine({ start: { x: left + size * 0.16, y: bottom + size * 0.48 }, end: corner, thickness });
  page.drawLine({ start: corner, end: { x: left + size * 0.84, y: bottom + size * 0.76 }, thickness });
}
