import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import type { PDFDocument } from 'pdf-lib';
import { catchError, defer, finalize, forkJoin, from, map, type Observable, of, switchMap, throwError } from 'rxjs';

import { CONTRACT_TEMPLATE_FONT_PATH } from '../../configs/admin-contract-templates.config';
import { CONTRACT_TEMPLATE_PDF_MAX_BYTES } from '../../configs/client-contracts.config';
import { PDF_MIME_TYPE } from '../../configs/pdf-upload.config';
import { copyContractLayoutPages, drawContractPageNumbers } from '../../domain/client-contracts/contract-layout-pdf';
import { ContractLayoutError } from '../../domain/client-contracts/contract-layout-plan';
import { drawContractPdf, prepareContractPdf } from '../../domain/client-contracts/contract-pdf-fill';
import type { ContractPdfFillResult, EmbeddedFont, VerifiedContractTemplate } from '../../types/contract-pdf';
import type { ContractValues } from '../../types/contract-template-configuration';

@Injectable({ providedIn: 'root' })
export class ContractPdfGenerator {
  private readonly document = inject(DOCUMENT);

  generate(snapshot: VerifiedContractTemplate, values: ContractValues, contractNumber: string): Observable<ContractPdfFillResult> {
    return defer(() => {
      const prepared = prepareContractPdf(snapshot, values, contractNumber);
      if (prepared.status === 'invalid-values') return of(prepared);
      const layout = prepared.kind === 'layout';
      if (!layout && !prepared.placements.length) return of({ status: 'missing-data' } as const);

      const text = prepared.placements.find(({ placement }) => placement.kind === 'text');
      const fontError = text ? { status: 'invalid-fields', errors: [{
        fieldId: text.placement.fieldId, placementIndex: text.placementIndex, code: 'invalid-font',
      }] } as const : null;
      const needsFont = !!text || (layout && prepared.pages.some(({ pageNumber }) => pageNumber !== null));
      return from(import('pdf-lib')).pipe(
        switchMap(async (lib) => {
          const source = await lib.PDFDocument.load(snapshot.pdfBytes, { updateMetadata: false, throwOnInvalidObject: true });
          if (!layout) return { target: source, lib };
          const target = await lib.PDFDocument.create();
          await copyContractLayoutPages(source, target, prepared.pages, lib);
          return { target, lib };
        }),
        switchMap((pdfs) => (needsFont ? this.embedFont(pdfs.target) : of(null)).pipe(map((font) => ({ ...pdfs, font })))),
        switchMap(async ({ target, lib, font }): Promise<ContractPdfFillResult> => {
          if (needsFont && !font) {
            if (fontError) return fontError;
            throw new ContractLayoutError('page-number');
          }
          const errors = drawContractPdf(target, prepared.placements, font);
          if (errors.length) return { status: 'invalid-fields', errors };
          if (layout) drawContractPageNumbers(target, prepared.pages, font, lib.rgb);

          if (font) {
            try {
              await font.pdfFont.embed();
            } catch (error) {
              if (fontError) return fontError;
              throw new ContractLayoutError('page-number', undefined, error);
            }
          }
          const bytes = await target.save({ addDefaultPage: false, updateFieldAppearances: false });
          if (bytes.byteLength > CONTRACT_TEMPLATE_PDF_MAX_BYTES) throw new ContractLayoutError('output-size');
          return { status: 'filled', pdf: new Blob([Uint8Array.from(bytes)], { type: PDF_MIME_TYPE }) };
        }),
      );
    }).pipe(catchError((error: unknown) => error instanceof ContractLayoutError
      ? of({ status: 'invalid-layout', code: error.code, page: error.page } as const)
      : throwError(() => error)));
  }

  private embedFont(pdf: PDFDocument): Observable<EmbeddedFont | null> {
    return defer(() => {
      const controller = new AbortController();
      return forkJoin({
        bytes: from(fetch(new URL(CONTRACT_TEMPLATE_FONT_PATH, this.document.baseURI), {
          credentials: 'omit', signal: controller.signal,
        })).pipe(switchMap((response) => response.ok ? response.arrayBuffer() : of(null))),
        fontkit: from(import('@pdf-lib/fontkit')).pipe(map((module) => module.default)),
      }).pipe(
        switchMap(({ bytes, fontkit }) => {
          if (bytes === null) return of(null);
          const data = new Uint8Array(bytes);
          const font = fontkit.create(data);
          pdf.registerFontkit({ create: () => font });
          return from(pdf.embedFont(data, { subset: true })).pipe(map((pdfFont) => ({ font, pdfFont })));
        }),
        catchError(() => of(null)),
        finalize(() => controller.abort()),
      );
    });
  }
}
