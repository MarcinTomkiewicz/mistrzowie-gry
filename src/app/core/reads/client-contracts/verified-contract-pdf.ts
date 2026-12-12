import { concatMap, finalize, from, map, switchMap, toArray, type Observable } from 'rxjs';

import { contractPdfSha256 } from '../../domain/client-contracts/contract-pdf-digest';
import { readStaticContractPdfAreas } from '../../domain/client-contracts/contract-pdf-geometry';
import type { VerifiedContractTemplate } from '../../types/contract-pdf';
import type { ContractConfiguration, ContractTemplate } from '../../types/contract-template';
import type { ContractPage } from '../../types/contract-template-configuration';
import { assertEdgeContract } from '../../utils/edge-contract';
import { loadPdfDocument } from '../../utils/pdf';

export function readVerifiedContractPdf(
  template: Pick<ContractTemplate, 'size_bytes' | 'original_filename'>, revision: ContractConfiguration, blob: Blob,
): Observable<VerifiedContractTemplate> {
  return readVerifiedContractPdfBytes(blob, { size_bytes: template.size_bytes, pdf_sha256: revision.pdf_sha256 }).pipe(
    concatMap((pdfBytes) => readVerifiedPages(pdfBytes).pipe(
      map((pages) => ({ original_filename: template.original_filename, revision, pdfBytes, pages })),
    )),
  );
}

export function readVerifiedContractPdfBytes(
  blob: Blob, expected: Pick<ContractTemplate, 'size_bytes' | 'pdf_sha256'>,
): Observable<ArrayBuffer> {
  assertEdgeContract(blob.size === expected.size_bytes, 'pdf.size_bytes', 'the downloaded PDF size');
  return from(blob.arrayBuffer()).pipe(
    concatMap((pdfBytes) => from(contractPdfSha256(pdfBytes)).pipe(map((hash) => {
      assertEdgeContract(hash === expected.pdf_sha256, 'pdf.pdf_sha256', 'the downloaded PDF digest');
      return pdfBytes;
    }))),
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
