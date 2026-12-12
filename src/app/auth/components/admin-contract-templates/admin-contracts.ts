import { Component, inject, viewChild } from '@angular/core';
import { provideTranslocoScope } from '@jsverse/transloco';
import { TabsModule } from 'primeng/tabs';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { ADMIN_CONTRACT_TEMPLATES_SCOPE, createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractAgreementArchive } from './contract-agreement-archive';
import { ContractPreparation } from './contract-preparation';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractTemplateCatalog } from './contract-template-catalog';
import { ContractTemplatesFacade } from './contract-templates-facade';

@Component({
  selector: 'app-admin-contracts',
  imports: [TabsModule, LoadingOverlay, ContractTemplateCatalog, ContractPreparation, ContractAgreementArchive],
  templateUrl: './admin-contracts.html',
  providers: [ContractTemplatesFacade, ContractPreparationFacade, provideTranslocoScope(ADMIN_CONTRACT_TEMPLATES_SCOPE, 'common')],
})
export class AdminContracts {
  private readonly templates = viewChild(ContractTemplateCatalog);
  protected readonly catalog = inject(ContractTemplatesFacade);
  protected readonly preparation = inject(ContractPreparationFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();

  canDeactivate() {
    return this.templates()?.canDeactivate() ?? true;
  }
}
