import type { PDFDocument } from 'pdf-lib';

import type { EmbeddedFont } from '../../types/contract-pdf';
import { ContractLayoutError, type ContractLayoutPage } from './contract-layout-plan';
import { contractPdfPageArea } from './contract-pdf-geometry';
import { fitContractPdfText } from './contract-pdf-text';

export async function copyContractLayoutPages(
  source: PDFDocument, target: PDFDocument, pages: readonly ContractLayoutPage[],
  { PDFArray, PDFName }: Pick<typeof import('pdf-lib'), 'PDFArray' | 'PDFName'>,
): Promise<void> {
  const copies = await target.copyPages(source, pages.map(({ sourceIndex }) => sourceIndex));
  for (const copy of copies) {
    // copyPages shares indirect resources, including a common /Contents array.
    // Isolate the array so overlay streams belong to just this copy.
    const contents = copy.node.Contents();
    if (contents instanceof PDFArray) copy.node.set(PDFName.Contents, contents.clone());
    target.addPage(copy);
  }
}

export function drawContractPageNumbers(
  target: PDFDocument, pages: readonly ContractLayoutPage[], font: EmbeddedFont | null, rgb: typeof import('pdf-lib')['rgb'],
): void {
  for (const [index, { pageNumber }] of pages.entries()) {
    if (pageNumber === null) continue;
    if (!font) throw new ContractLayoutError('page-number', index + 1);
    const fitted = fitContractPdfText(String(index + 1), { ...pageNumber, multiline: false }, font.font);
    if (!fitted) throw new ContractLayoutError('page-number', index + 1);
    const page = target.getPage(index);
    const origin = contractPdfPageArea(page);
    const [r, g, b] = [1, 3, 5].map((offset) => parseInt(pageNumber.color.slice(offset, offset + 2), 16) / 255);
    const color = rgb(r, g, b);
    for (const line of fitted.lines) {
      const remaining = pageNumber.width - font.pdfFont.widthOfTextAtSize(line.text, fitted.size);
      const shift = pageNumber.align === 'left' ? 0 : pageNumber.align === 'center' ? remaining / 2 : remaining;
      page.drawText(line.text, {
        x: origin.x + pageNumber.x + Math.max(line.x, shift), y: origin.y + pageNumber.y + line.y,
        font: font.pdfFont, size: fitted.size, color,
      });
    }
  }
}
