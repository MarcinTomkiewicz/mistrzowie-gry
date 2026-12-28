import { Component, inject, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { FloatLabelModule } from 'primeng/floatlabel';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';

import { FileUpload } from '../../../common/file-upload/file-upload';
import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { PdfViewerDialog } from '../../../common/pdf-viewer-dialog/pdf-viewer-dialog';
import { CONTRACT_TEMPLATE_PDF_MAX_BYTES } from '../../../core/configs/client-contracts.config';
import { PDF_UPLOAD_OPTIONS } from '../../../core/configs/pdf-upload.config';
import { isAgreementFilename } from '../../../core/domain/client-contracts/contract-agreement-validation';
import type { ContractArchivedAgreement, ContractPartyKind } from '../../../core/types/contract-agreement';
import { formatTimestampLabel } from '../../../core/utils/date';
import { contractPdfValidator } from '../../../core/validators/contract-pdf.validator';
import { ReadError } from '../../common/read-error/read-error';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractAgreementArchiveFacade } from './contract-agreement-archive-facade';

@Component({
  selector: 'app-contract-agreement-archive',
  imports: [
    ButtonModule, DialogModule, FileUpload, FloatLabelModule, ReactiveFormsModule, InputTextModule, LoadingOverlay,
    PdfViewerDialog, ReadError, ResponsiveTableCell, SelectModule, TableModule,
  ],
  templateUrl: './contract-agreement-archive.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [ContractAgreementArchiveFacade],
})
export class ContractAgreementArchive {
  readonly editRequested = output<string>();
  protected readonly archive = inject(ContractAgreementArchiveFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();

  readonly blocksExit = this.archive.blocksExit;
  protected readonly target = signal<ContractArchivedAgreement | null>(null);
  protected readonly uploadOptions = { ...PDF_UPLOAD_OPTIONS, maxFileSize: CONTRACT_TEMPLATE_PDF_MAX_BYTES, multiple: false };
  protected readonly uploadForm = new FormGroup({
    file: new FormControl<File | null>(null, [Validators.required, contractPdfValidator, (control) => {
      const file: File | null = control.value;
      return file === null || isAgreementFilename(file.name) ? null : { filename: true };
    }]),
  });

  protected closeUpload(): void {
    this.target.set(null);
    this.uploadForm.reset();
  }

  protected confirmUpload(): void {
    const row = this.target();
    const file = this.uploadForm.controls.file.value;
    this.uploadForm.markAllAsTouched();
    if (!row || !file || this.uploadForm.invalid || this.blocksExit()) return;
    this.archive.uploadSigned(row, file);
    this.closeUpload();
  }

  protected partyKindLabel(kind: ContractPartyKind): string {
    return this.i18n.agreement().kinds[kind];
  }

  protected savedAt(timestamp: string): string | null {
    return formatTimestampLabel(timestamp, 'pl-PL', 'Europe/Warsaw');
  }
}
