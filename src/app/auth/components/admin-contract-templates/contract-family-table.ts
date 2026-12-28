import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';

import type { ContractFamily } from '../../../core/types/contract-template';
import type { ContractFamilyRow } from '../../../core/types/contract-template-catalog-state';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractFamilyProducts } from './contract-family-products';

@Component({
  selector: 'app-contract-family-table',
  imports: [ButtonModule, TableModule, ResponsiveTableCell, ContractFamilyProducts],
  host: { class: 'd-block w-100 overflow-x-auto' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-family-table.html',
})
export class ContractFamilyTable {
  readonly rows = input.required<ContractFamilyRow[]>();
  readonly canAct = input.required<boolean>();
  readonly canEditMapping = input.required<boolean>();
  readonly editMappingRequested = output<ContractFamily>();
  readonly renameRequested = output<ContractFamily>();
  readonly deleteRequested = output<ContractFamily>();
  protected readonly i18n = createAdminContractTemplatesI18n();
}
