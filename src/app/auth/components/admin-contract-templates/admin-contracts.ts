import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { provideTranslocoScope } from '@jsverse/transloco';
import { type Tabs, TabsModule } from 'primeng/tabs';
import { isObservable, of, switchMap } from 'rxjs';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { ADMIN_CONTRACT_TEMPLATES_SCOPE, createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractAgreementArchive } from './contract-agreement-archive';
import { ContractAgreementSave } from './contract-agreement-save';
import { ContractPreparation } from './contract-preparation';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractTemplateCatalog } from './contract-template-catalog';
import { ContractTemplatesFacade } from './contract-templates-facade';

@Component({
  selector: 'app-admin-contracts',
  imports: [TabsModule, LoadingOverlay, ContractTemplateCatalog, ContractPreparation, ContractAgreementArchive],
  templateUrl: './admin-contracts.html',
  providers: [ContractTemplatesFacade, ContractAgreementSave, ContractPreparationFacade, provideTranslocoScope(ADMIN_CONTRACT_TEMPLATES_SCOPE, 'common')],
})
export class AdminContracts {
  private readonly templates = viewChild(ContractTemplateCatalog);
  private readonly preparationView = viewChild(ContractPreparation);
  private readonly archiveView = viewChild(ContractAgreementArchive);
  protected readonly archiveLocked = computed(() => this.archiveView()?.blocksExit() ?? false);
  protected readonly activeTab = signal<'templates' | 'prepare' | 'archive'>('templates');
  protected readonly catalog = inject(ContractTemplatesFacade);
  protected readonly preparation = inject(ContractPreparationFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();

  canDeactivate() {
    if (this.preparation.save.blocksExit() || this.archiveLocked()) return false;
    const catalog = this.templates()?.canDeactivate() ?? true;
    return (isObservable(catalog) ? catalog : of(catalog)).pipe(
      switchMap((accepted) => accepted && !this.archiveLocked()
        ? this.preparationView()?.guardUnsavedChanges() ?? of(true) : of(false)),
    );
  }

  protected selectTab(tabs: Tabs, next: string | number | undefined): void {
    if (next === this.activeTab() || (next !== 'templates' && next !== 'prepare' && next !== 'archive')) return;
    if (this.archiveLocked()) {
      tabs.updateValue('archive');
      return;
    }
    const view = this.preparationView();
    if (!view) {
      this.activeTab.set(next);
      return;
    }
    // PrimeNG has already changed its selection. Keep the form mounted until the decision.
    tabs.updateValue('prepare');
    view.guardUnsavedChanges().subscribe((accepted) => {
      if (!accepted) return;
      this.preparation.reset();
      this.activeTab.set(next);
    });
  }

  protected openEdit(id: string): void {
    if (this.archiveLocked()) return;
    this.preparation.openEdit(id);
    this.activeTab.set('prepare');
  }
}
