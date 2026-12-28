import { Component, computed, inject, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { provideTranslocoScope } from '@jsverse/transloco';
import { type Tabs, TabsModule } from 'primeng/tabs';
import { isObservable, of, switchMap } from 'rxjs';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { ADMIN_CONTRACT_TEMPLATES_SCOPE, createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractAgreementArchive } from './contract-agreement-archive';
import { ContractAgreementSave } from './contract-agreement-save';
import { ContractFamilies } from './contract-families';
import { ContractPreparation } from './contract-preparation';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractTemplateCatalog } from './contract-template-catalog';
import { ContractTemplatesFacade } from './contract-templates-facade';

@Component({
  selector: 'app-admin-contracts',
  imports: [TabsModule, LoadingOverlay, ContractTemplateCatalog, ContractPreparation, ContractFamilies, ContractAgreementArchive],
  templateUrl: './admin-contracts.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [ContractTemplatesFacade, ContractAgreementSave, ContractPreparationFacade, provideTranslocoScope(ADMIN_CONTRACT_TEMPLATES_SCOPE, 'common')],
})
export class AdminContracts {
  private readonly templates = viewChild(ContractTemplateCatalog);
  private readonly preparationView = viewChild(ContractPreparation);
  private readonly familiesView = viewChild(ContractFamilies);
  private readonly archiveView = viewChild(ContractAgreementArchive);
  protected readonly activeTab = signal<'prepare' | 'templates' | 'families' | 'archive'>('prepare');
  protected readonly catalog = inject(ContractTemplatesFacade);
  private readonly preparation = inject(ContractPreparationFacade);
  protected readonly locked = computed(() =>
    this.preparation.save.blocksExit() || this.catalog.saving() || !!this.archiveView()?.blocksExit());
  protected readonly i18n = createAdminContractTemplatesI18n();

  canDeactivate() {
    if (this.locked()) return false;
    const catalog = this.templates()?.canDeactivate() ?? true;
    return (isObservable(catalog) ? catalog : of(catalog)).pipe(
      switchMap((accepted) => accepted && !this.locked()
        ? this.activeEditor()?.guardUnsavedChanges() ?? of(true) : of(false)),
    );
  }

  protected selectTab(tabs: Tabs, next: string | number | undefined): void {
    const current = this.activeTab();
    if (next === current || (next !== 'templates' && next !== 'prepare' && next !== 'families' && next !== 'archive')) return;
    if (this.locked() || (next === 'prepare' && this.catalog.busy())) {
      tabs.updateValue(current);
      return;
    }
    const view = this.activeEditor();
    if (!view) {
      this.activeTab.set(next);
      return;
    }
    // PrimeNG has already changed its selection. Keep the form mounted until the decision.
    tabs.updateValue(current);
    view.guardUnsavedChanges().subscribe((accepted) => {
      if (!accepted || this.locked() || this.activeTab() !== current) return;
      if (current === 'prepare') this.preparation.reset();
      this.activeTab.set(next);
    });
  }

  protected openEdit(id: string): void {
    if (this.activeTab() !== 'archive' || this.locked()) return;
    this.preparation.openEdit(id);
    this.activeTab.set('prepare');
  }

  private activeEditor() {
    return this.preparationView() ?? this.familiesView();
  }
}
