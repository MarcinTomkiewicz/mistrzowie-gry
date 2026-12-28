import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { TableModule } from 'primeng/table';

import type { ContractTemplateRow } from '../../../core/types/contract-template-catalog-state';
import { DocumentOperations } from '../../common/document-operations/document-operations';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';

@Component({
  selector: 'app-contract-template-table',
  imports: [TableModule, ResponsiveTableCell, DocumentOperations],
  host: { class: 'd-block w-100 overflow-x-auto' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-template-table.html',
})
export class ContractTemplateTable {
  readonly rows = input.required<ContractTemplateRow[]>();
  readonly canAct = input.required<boolean>();
  protected readonly i18n = createAdminContractTemplatesI18n();
}
