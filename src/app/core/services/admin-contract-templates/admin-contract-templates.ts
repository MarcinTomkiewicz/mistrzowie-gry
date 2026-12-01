import { DocumentFiles } from '../document-files/document-files';
import { DOCUMENT } from '@angular/common';
import type { PDFDocument } from 'pdf-lib';
import { inject, Injectable } from '@angular/core';
import { catchError, concatMap, defer, finalize, forkJoin, from, map, type Observable, of, switchMap, toArray } from 'rxjs';

import { CONTRACT_TEMPLATE_FONT_PATH, CONTRACT_TEMPLATE_PDF_PATH_PREFIX } from '../../configs/admin-contract-templates.config';
import { PDF_MIME_TYPE } from '../../configs/pdf-upload.config';
import { drawContractPdf, getRenderablePlacements } from '../../domain/client-contracts/contract-pdf-fill';
import { readStaticContractPdfAreas } from '../../domain/client-contracts/contract-pdf-geometry';
import { loadPdfDocument } from '../../utils/pdf';
import { equalJson } from '../../domain/client-contracts/contract-template-validation';
import {
  readActiveTemplate,
  readConfiguration,
  readDeletedFamily,
  readDeletedTemplate,
  readFamilies,
  readFamily,
  readStagedTemplate,
  readTemplateDownload,
  readTemplates,
} from '../../reads/client-contracts/admin-contract-templates.contract';
import type {
  ContractConfiguration, ContractFamily, ContractTemplate, ContractFamilyExpectation, ContractFamilyWrite, ContractTemplateArtifact, ContractTemplateUpload,
} from '../../types/contract-template';
import type { ConfigurationMode, ContractPage, ContractTemplateConfiguration, ContractValues } from '../../types/contract-template-configuration';
import type { CatalogContractTemplate, ContractPdfFillResult, EmbeddedFont, VerifiedContractTemplate } from '../../types/contract-pdf';
import { assertEdgeContract } from '../../utils/edge-contract';
import { Backend } from '../backend/backend';
import { Platform } from '../platform/platform';

const ENDPOINT = 'admin-client-contracts';

@Injectable({ providedIn: 'root' })
export class AdminContractTemplates {
  private readonly files = inject(DocumentFiles);
  private readonly document = inject(DOCUMENT);
  private readonly backend = inject(Backend);
  private readonly platform = inject(Platform);

  loadTemplate(template: ContractTemplate, mode: ConfigurationMode): Observable<CatalogContractTemplate> {
    return defer(() => {
      if (!this.platform.isBrowser) throw new Error('Contract templates are available in the browser.');
      return this.getConfiguration(template.template_id, mode).pipe(switchMap((revision) => {
        assertEdgeContract(revision.pdf_sha256 === template.pdf_sha256 &&
          (mode === 'catalog' || revision.family === template.family), 'template', 'matching PDF digest and generator family');
        if (revision.status === 'retired') return of({ original_filename: template.original_filename, revision });
        const request = this.getDownloadUrl(template.template_id, mode === 'generator' ? 'active_template' : 'template');
        return this.files.readPrivatePdf(request, CONTRACT_TEMPLATE_PDF_PATH_PREFIX).pipe(
          switchMap(({ blob }) => this.verifyTemplate(template, revision, blob)),
        );
      }));
    });
  }

  private verifyTemplate(template: ContractTemplate, revision: ContractConfiguration, blob: Blob): Observable<VerifiedContractTemplate> {
    assertEdgeContract(blob.size === template.size_bytes, 'template.size_bytes', 'the downloaded PDF size');
    return from(blob.arrayBuffer()).pipe(
      concatMap((pdfBytes) => from(crypto.subtle.digest('SHA-256', pdfBytes)).pipe(map((digest) => {
        const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
        assertEdgeContract(hash === revision.pdf_sha256, 'template.pdf_sha256', 'the downloaded PDF digest');
        return pdfBytes;
      }))),
      concatMap((pdfBytes) => this.readVerifiedPages(pdfBytes).pipe(
        map((pages) => ({ original_filename: template.original_filename, revision, pdfBytes, pages })),
      )),
    );
  }

  private readVerifiedPages(bytes: ArrayBuffer): Observable<ContractPage[]> {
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

  generatePdf(snapshot: VerifiedContractTemplate, values: ContractValues): Observable<ContractPdfFillResult> {
    return defer(() => {
      const config = snapshot.revision.configuration;
      if (!config) throw new Error('Missing PDF configuration.');
      const placements = getRenderablePlacements(config, values);
      if (!placements.length) return of({ status: 'missing-data' } as const);

      const text = placements.find(({ placement }) => placement.kind === 'text');
      const fontError = text ? { status: 'invalid-fields', errors: [{
        fieldId: text.placement.fieldId, placementIndex: text.placementIndex, code: 'invalid-font',
      }] } as const : null;
      return from(import('pdf-lib')).pipe(
        switchMap(({ PDFDocument }) => PDFDocument.load(snapshot.pdfBytes, { updateMetadata: false, throwOnInvalidObject: true })),
        switchMap((pdf) => (text ? this.embedFont(pdf) : of(null)).pipe(map((font) => ({ pdf, font })))),
        switchMap(({ pdf, font }) => {
          if (fontError && !font) return of(fontError);
          const errors = drawContractPdf(pdf, config, placements, font);
          if (errors.length) return of({ status: 'invalid-fields', errors } as const);

          const embedded = font
            ? defer(() => font.pdfFont.embed()).pipe(map(() => null), catchError(() => of(fontError)))
            : of(null);
          return embedded.pipe(
            switchMap((error) => error ? of(error) :
              from(pdf.save({ addDefaultPage: false, updateFieldAppearances: false })).pipe(map((bytes) => ({
                status: 'filled',
                pdf: new Blob([Uint8Array.from(bytes)], { type: PDF_MIME_TYPE }),
              } as const)))),
          );
        }),
      );
    });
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

  readCatalog() {
    return forkJoin({
      templates: this.backend.invokeEdgeData(ENDPOINT, { action: 'listTemplates' }, readTemplates),
      families: this.backend.invokeEdgeData(ENDPOINT, { action: 'listFamilies' }, readFamilies),
    }).pipe(map((catalog) => {
      const keys = new Set(catalog.families.map(({ family }) => family));
      const ids = new Set(catalog.families.map(({ family_id }) => family_id));
      assertEdgeContract(keys.size === catalog.families.length && ids.size === catalog.families.length &&
        catalog.templates.every(({ family }) => keys.has(family)), 'catalog', 'consistent contract families and templates');
      return catalog;
    }));
  }

  createFamily(family: string, label: string) {
    return this.writeFamily({ action: 'createFamily', family, label });
  }

  renameFamily(current: ContractFamily, label: string) {
    return this.writeFamily({
      action: 'renameFamily',
      ...this.familyExpectation(current),
      label,
    });
  }

  deleteFamily(current: ContractFamily) {
    return this.backend.invokeEdgeData(ENDPOINT, { action: 'deleteFamily', ...this.familyExpectation(current) }, readDeletedFamily).pipe(map((result) => {
      assertEdgeContract(result.family === current.family && result.family_id === current.family_id,
        'response.data', 'the deleted family instance');
      return result;
    }));
  }

  getConfiguration(templateId: string, mode: ConfigurationMode) {
    return this.backend.invokeEdgeData(ENDPOINT, { action: 'getTemplateConfiguration', template_id: templateId, mode }, readConfiguration)
      .pipe(map((row) => {
        assertEdgeContract(row.template_id === templateId &&
          (mode === 'catalog' || (row.status === 'active' && row.configuration !== null)),
        'response.data', 'the requested template configuration');
        return row;
      }));
  }

  saveConfiguration(target: ContractConfiguration, configuration: ContractTemplateConfiguration) {
    return this.changeConfiguration(target, { action: 'saveTemplateConfiguration', configuration });
  }

  readCopySource(target: ContractConfiguration, sourceId: string) {
    return this.getConfiguration(sourceId, 'catalog').pipe(
      map((source) => source.configuration && source.family === target.family ? source : null),
    );
  }

  copyConfiguration(target: ContractConfiguration, source: ContractConfiguration, pages: ContractPage[]) {
    return this.changeConfiguration(target, {
      action: 'copyTemplateConfiguration',
      source_template_id: source.template_id,
      source_revision: source.configuration_revision,
      pages,
    });
  }

  readCurrentRevision(revision: Pick<ContractConfiguration, 'template_id' | 'pdf_sha256'>) {
    return this.getConfiguration(revision.template_id, 'catalog').pipe(map((current) => {
      assertEdgeContract(current.pdf_sha256 === revision.pdf_sha256, 'template', 'the same document identity');
      return current;
    }));
  }

  reassignTemplate(snapshot: ContractConfiguration, target: ContractFamily) {
    return this.backend.invokeEdgeData(ENDPOINT, {
      action: 'reassignTemplate',
      ...this.revisionArgs(snapshot),
      expected_family: snapshot.family,
      target_family: target.family,
      target_family_id: target.family_id,
    }, readConfiguration).pipe(map((row) => {
      assertEdgeContract(row.template_id === snapshot.template_id && row.family === target.family &&
        row.status === 'staged' && row.pdf_sha256 === snapshot.pdf_sha256 &&
        row.configuration_revision === snapshot.configuration_revision + 1 &&
        row.configuration_updated_at === snapshot.configuration_updated_at &&
        equalJson(row.configuration, snapshot.configuration),
      'response.data', 'the reassigned template with its configuration preserved');
      return row;
    }));
  }

  upload({ family, file }: ContractTemplateUpload) {
    const body = new FormData();
    body.append('action', 'uploadTemplate');
    body.append('family', family.family);
    body.append('expected_family_id', family.family_id);
    body.append('file', file);
    return this.backend.invokeEdgeData(ENDPOINT, body, readStagedTemplate).pipe(map((result) => {
      assertEdgeContract(result.family === family.family, 'response.data.family', 'the requested family');
      return result;
    }));
  }

  approve(target: ContractConfiguration) {
    return this.backend.invokeEdgeData(ENDPOINT, {
      action: 'approveTemplate',
      ...this.revisionArgs(target),
      confirm_preview: true,
    }, readActiveTemplate).pipe(map((result) => {
      assertEdgeContract(result.template_id === target.template_id && result.family === target.family,
        'response.data', 'the approved template');
      return result;
    }));
  }

  private changeConfiguration(target: ContractConfiguration, request: object) {
    return this.backend.invokeEdgeData(ENDPOINT, { ...request, ...this.revisionArgs(target) }, readConfiguration).pipe(map((row) => {
      assertEdgeContract(row.template_id === target.template_id && row.family === target.family &&
        row.pdf_sha256 === target.pdf_sha256 && row.status === 'staged' && row.configuration !== null &&
        row.configuration_revision === target.configuration_revision + 1,
      'response.data', 'the next configuration revision');
      return row;
    }));
  }

  private revisionArgs(target: ContractConfiguration) {
    return {
      template_id: target.template_id,
      pdf_sha256: target.pdf_sha256,
      expected_revision: target.configuration_revision,
    };
  }

  deleteTemplate(templateId: string, confirmActive: boolean) {
    return this.backend.invokeEdgeData(ENDPOINT, {
      action: 'deleteTemplate',
      template_id: templateId,
      confirm_active: confirmActive,
    }, readDeletedTemplate).pipe(map((result) => {
      assertEdgeContract(result.template_id === templateId, 'response.data.template_id', 'the requested template');
      return result;
    }));
  }

  getDownloadUrl(templateId: string, artifactType: ContractTemplateArtifact = 'template') {
    return this.backend.invokeEdgeData(ENDPOINT, {
      action: 'getDownloadUrl',
      artifact_type: artifactType,
      artifact_id: templateId,
    }, readTemplateDownload);
  }

  private writeFamily(request: ContractFamilyWrite) {
    return this.backend.invokeEdgeData(ENDPOINT, request, readFamily).pipe(map((result) => {
      assertEdgeContract(result.family === request.family && result.label === request.label &&
        (request.action === 'createFamily' || result.family_id === request.expected_family_id),
      'response.data', 'the requested family and label');
      return result;
    }));
  }

  private familyExpectation(current: ContractFamily): ContractFamilyExpectation {
    return { family: current.family, expected_family_id: current.family_id, expected_label: current.label };
  }
}
