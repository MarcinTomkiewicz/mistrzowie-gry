import { concatMap, finalize, from, map, switchMap, toArray, type Observable } from 'rxjs';

import { readStaticContractPdfAreas } from '../../domain/client-contracts/contract-pdf-geometry';
import type { VerifiedContractTemplate } from '../../types/contract-pdf';
import type { ContractConfiguration, ContractTemplate } from '../../types/contract-template';
import type { ContractPage } from '../../types/contract-template-configuration';
import { assertEdgeContract } from '../../utils/edge-contract';
import { loadPdfDocument } from '../../utils/pdf';

export function readVerifiedContractPdf(
  template: ContractTemplate, revision: ContractConfiguration, blob: Blob,
): Observable<VerifiedContractTemplate> {
  assertEdgeContract(blob.size === template.size_bytes, 'template.size_bytes', 'the downloaded PDF size');
  return from(blob.arrayBuffer()).pipe(
    concatMap((pdfBytes) => from(crypto.subtle.digest('SHA-256', pdfBytes)).pipe(map((digest) => {
      const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
      assertEdgeContract(hash === revision.pdf_sha256, 'template.pdf_sha256', 'the downloaded PDF digest');
      return pdfBytes;
    }))),
    concatMap((pdfBytes) => readVerifiedPages(pdfBytes).pipe(
      map((pages) => ({ original_filename: template.original_filename, revision, pdfBytes, pages })),
    )),
  );
}

function readVerifiedPages(bytes: ArrayBuffer): Observable<ContractPage[]> {
  return from(import('pdf-lib')).pipe(
    switchMap((lib) => from(lib.PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true }))
      .pipe(map((pdf) => readStaticContractPdfAreas(pdf, lib)))),
    switchMap((areas) => {
      const controller = new AbortController();
      return loadPdfDocument(new Uint8Array(bytes.slice(0)), controller.signal).pipe(
        switchMap((document) => {
          assertEdgeContract(document.numPages === areas.length, 'pages', 'the verified PDF page count');
          return from(areas).pipe(
            concatMap((area, index) => from(document.getPage(index + 1)).pipe(map((page) => {
              const [left, bottom, right, top] = page.view;
              assertEdgeContract(page.rotate % 360 === 0 && page.userUnit === 1 &&
                left === area.x && bottom === area.y && right - left === area.width && top - bottom === area.height,
              'pages', 'matching PDF reader and writer geometry');
              return { width: area.width, height: area.height };
            }))),
            toArray(),
          );
        }),
        finalize(() => controller.abort()),
      );
    }),
  );
}
