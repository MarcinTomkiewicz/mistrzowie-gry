import { inject, Injectable } from '@angular/core';
import { catchError, defer, forkJoin, map, of, switchMap } from 'rxjs';

import {
  CONTRACT_AGREEMENT_PDF_PATH_PREFIX, CONTRACT_TEMPLATE_PDF_PATH_PREFIX, CONTRACTS_ENDPOINT, GENERATED_CONTRACT_PDF_FILENAME,
} from '../../configs/admin-contract-templates.config';
import { matchesAgreementReceipt } from '../../domain/client-contracts/contract-agreement-validation';
import { equalJson } from '../../domain/client-contracts/contract-template-validation';
import {
  readAgreementDownload, readAgreementEdit, readAgreementReceipt, readAgreementTemplateDownload,
  readArchivedAgreements, readContractCounterparties, readSignedAgreementDownload, readUploadState,
} from '../../reads/client-contracts/contract-agreement.contract';
import { readVerifiedContractPdf, readVerifiedContractPdfBytes } from '../../reads/client-contracts/verified-contract-pdf';
import type {
  ContractAgreementUpload, ContractArchivedAgreement, ContractPdfUpload, ContractSeries, ContractVersionTarget,
} from '../../types/contract-agreement';
import type { ContractConfiguration } from '../../types/contract-template';
import { EdgeFunctionError } from '../../types/edge-function-error';
import { assertEdgeContract } from '../../utils/edge-contract';
import { Backend } from '../backend/backend';
import { DocumentFiles } from '../document-files/document-files';
import { AdminContractTemplates } from './admin-contract-templates';

export class CurrentAgreementPdfMismatch extends Error {}

@Injectable({ providedIn: 'root' })
export class AdminContractAgreements {
  private readonly backend = inject(Backend);
  private readonly files = inject(DocumentFiles);
  private readonly templates = inject(AdminContractTemplates);

  listAgreements() {
    return this.backend.invokeEdgeData(CONTRACTS_ENDPOINT, { action: 'listAgreements' }, readArchivedAgreements);
  }

  listCounterparties() {
    return this.backend.invokeEdgeData(CONTRACTS_ENDPOINT, { action: 'listCounterparties' }, readContractCounterparties);
  }

  allocate(operationId: string, revision: ContractConfiguration, series: ContractSeries, date: string) {
    return this.backend.rpc<unknown>('allocate_admin_client_contract_number', {
      p_operation_id: operationId,
      p_template_id: revision.template_id,
      p_expected_revision: revision.configuration_revision,
      p_template_sha256: revision.pdf_sha256,
      p_series: series,
      p_contract_date: date,
    }).pipe(map((value) => {
      const row = readUploadState(value, 'allocation');
      assertEdgeContract(row.operationId === operationId && row.templateId === revision.template_id &&
        row.templateRevision === revision.configuration_revision && row.templateSha256 === revision.pdf_sha256 &&
        row.series === series && row.contractDate === date && row.status === 'allocated',
      'allocation', 'the requested initial allocation');
      return row.contractNumber;
    }));
  }

  cancel(operationId: string) {
    return this.backend.rpc<unknown>('cancel_admin_client_contract_number', { p_operation_id: operationId }).pipe(
      map((value) => {
        const row = readUploadState(value, 'cancellation');
        assertEdgeContract(row.operationId === operationId && row.status === 'cancelled',
          'cancellation', 'the cancelled allocation');
        return row;
      }),
    );
  }

  saveAgreement(operation: ContractAgreementUpload, pdf: Blob) {
    return this.registerAgreement({ kind: 'agreement', operation }, pdf, GENERATED_CONTRACT_PDF_FILENAME).pipe(
      map((receipt) => {
        assertEdgeContract(receipt.artifact_kind === 'agreement', 'receipt.artifact_kind', 'an unsigned agreement');
        return receipt;
      }),
    );
  }

  saveSignedAgreement(operation: ContractVersionTarget, file: File, row: ContractArchivedAgreement) {
    return this.registerAgreement({ kind: 'signed', operation }, file, file.name).pipe(map((receipt) => {
      assertEdgeContract(receipt.artifact_kind === 'signed' && receipt.document_id === row.document_id &&
        receipt.version_id === row.version_id && receipt.version_number === row.version_number &&
        receipt.contract_number === row.contract_number && receipt.template_id === row.template_id &&
        receipt.counterparty_id === row.counterparty_id, 'receipt', 'the selected agreement and its signed version');
      return receipt;
    }));
  }

  private registerAgreement(upload: ContractPdfUpload, pdf: Blob, filename: string) {
    const form = new FormData();
    form.set('action', upload.kind === 'signed' ? 'saveSignedAgreement' : 'saveAgreement');
    form.set('operation', JSON.stringify(upload.operation));
    form.set('file', pdf, filename);
    return this.backend.invokeEdgeData(CONTRACTS_ENDPOINT, form, readAgreementReceipt).pipe(map((receipt) => {
      assertEdgeContract(matchesAgreementReceipt(receipt, upload), 'receipt', 'the requested artifact and version');
      return receipt;
    }));
  }

  readEdit(documentId: string) {
    return this.backend.rpc<unknown>('get_admin_client_contract_for_edit', { p_document_id: documentId }).pipe(
      map((value) => readAgreementEdit(value, 'edit')),
      switchMap((edit) => {
        assertEdgeContract(edit.document_id === documentId, 'edit.document_id', 'the requested document');
        return forkJoin({
          revision: this.templates.getConfiguration(edit.template_id, 'catalog'),
          file: this.backend.invokeEdgeData(CONTRACTS_ENDPOINT, {
            action: 'getDownloadUrl', artifact_type: 'agreement_template', artifact_id: documentId,
          }, readAgreementTemplateDownload),
        }).pipe(switchMap(({ revision, file }) => {
          assertEdgeContract((revision.status === 'active' || revision.status === 'retired') &&
            revision.configuration_revision === edit.template_revision && revision.pdf_sha256 === edit.template_sha256 &&
            equalJson(revision.configuration, edit.configuration) && file.template_id === edit.template_id &&
            file.pdf_sha256 === edit.template_sha256 && file.contract_number === edit.contract_number,
          'edit', 'the pinned template revision and original PDF');
          return this.files.readPrivatePdf(of(file), CONTRACT_TEMPLATE_PDF_PATH_PREFIX).pipe(
            switchMap(({ blob, filename }) => readVerifiedContractPdf(
              { size_bytes: file.size_bytes, original_filename: filename }, { ...revision, configuration: edit.configuration }, blob,
            )),
            map((snapshot) => ({ edit, snapshot })),
          );
        }));
      }),
    );
  }

  readPdf(
    id: string, type: 'agreement' | 'agreement_version',
    expected: Pick<ContractArchivedAgreement, 'download_filename' | 'pdf_sha256' | 'size_bytes'>,
  ) {
    const request = this.backend.invokeEdgeData(CONTRACTS_ENDPOINT, {
      action: 'getDownloadUrl', artifact_type: type, artifact_id: id,
    }, readAgreementDownload);
    return request.pipe(switchMap((file) => defer(() => this.verifiedPdf(file, expected.download_filename, expected)).pipe(
      catchError((error: unknown) => {
        if (type === 'agreement' && error instanceof EdgeFunctionError && error.code === 'EDGE_INVALID_SUCCESS_RESPONSE') {
          throw new CurrentAgreementPdfMismatch(error.message, { cause: error });
        }
        throw error;
      }),
    )));
  }

  readSignedPdf(row: ContractArchivedAgreement) {
    return this.backend.invokeEdgeData(CONTRACTS_ENDPOINT, {
      action: 'getDownloadUrl', artifact_type: 'signed_agreement', artifact_id: row.document_id,
    }, readSignedAgreementDownload).pipe(switchMap((file) => {
      assertEdgeContract(row.signed_artifact_id !== null && row.signed_download_filename !== null &&
        new URL(file.url).pathname === CONTRACT_AGREEMENT_PDF_PATH_PREFIX + row.signed_artifact_id + '.pdf',
      'url', 'the registered signed artifact');
      return this.verifiedPdf(file, row.signed_download_filename, file);
    }));
  }

  private verifiedPdf(
    file: ReturnType<typeof readAgreementDownload>, filename: string,
    expected: Pick<ContractArchivedAgreement, 'pdf_sha256' | 'size_bytes'>,
  ) {
    assertEdgeContract(file.filename === filename, 'filename', 'the archived filename');
    return this.files.readPrivatePdf(of(file), CONTRACT_AGREEMENT_PDF_PATH_PREFIX).pipe(
      switchMap(({ blob }) => readVerifiedContractPdfBytes(blob, expected).pipe(map(() => blob))),
    );
  }
}
