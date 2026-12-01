import { Component, inject, input } from '@angular/core';

import { PdfViewerDialog } from '../../../common/pdf-viewer-dialog/pdf-viewer-dialog';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractAgreementActions } from './contract-agreement-actions';
import { ContractPreparationFacade } from './contract-preparation-facade';

@Component({
  selector: 'app-contract-generated-pdf',
  imports: [ContractAgreementActions, PdfViewerDialog],
  templateUrl: './contract-generated-pdf.html',
})
export class ContractGeneratedPdf {
  readonly allowSave = input(false);
  protected readonly facade = inject(ContractPreparationFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();
}
