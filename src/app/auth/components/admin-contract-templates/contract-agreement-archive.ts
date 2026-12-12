import { Component, inject, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { FloatLabelModule } from 'primeng/floatlabel';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { PdfViewerDialog } from '../../../common/pdf-viewer-dialog/pdf-viewer-dialog';
import type { ContractPartyKind } from '../../../core/types/contract-agreement';
import { formatTimestampLabel } from '../../../core/utils/date';
import { ReadError } from '../../common/read-error/read-error';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractAgreementArchiveFacade } from './contract-agreement-archive-facade';

@Component({
  selector: 'app-contract-agreement-archive',
  imports: [ButtonModule, FloatLabelModule, ReactiveFormsModule, InputTextModule, LoadingOverlay, PdfViewerDialog, ReadError, ResponsiveTableCell, SelectModule, TableModule],
  templateUrl: './contract-agreement-archive.html',
  providers: [ContractAgreementArchiveFacade],
})
export class ContractAgreementArchive {
  readonly editRequested = output<string>();
  protected readonly archive = inject(ContractAgreementArchiveFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();

  protected partyKindLabel(kind: ContractPartyKind): string {
    return this.i18n.agreement().kinds[kind];
  }

  protected savedAt(timestamp: string): string | null {
    return formatTimestampLabel(timestamp, 'pl-PL', 'Europe/Warsaw');
  }
}
