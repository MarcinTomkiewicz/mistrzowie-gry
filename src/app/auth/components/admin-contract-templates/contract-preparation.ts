import { ReadError } from '../../common/read-error/read-error';
import { Component, afterNextRender, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IftaLabelModule } from 'primeng/iftalabel';
import { SelectModule } from 'primeng/select';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractGeneratedPdf } from './contract-generated-pdf';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractTemplatesFacade } from './contract-templates-facade';
import { ContractValuesForm } from './contract-values-form';

@Component({
  selector: 'app-contract-preparation',
  imports: [FormsModule, ReadError, IftaLabelModule, SelectModule, LoadingOverlay, ContractValuesForm, ContractGeneratedPdf],
  templateUrl: './contract-preparation.html',
})
export class ContractPreparation {
  protected readonly facade = inject(ContractPreparationFacade);
  protected readonly catalog = inject(ContractTemplatesFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly family = signal<string | null>(null);

  constructor() {
    effect(() => {
      const family = this.family();
      const templates = this.catalog.loading() || this.catalog.loadFailed() ? null : this.catalog.templates();
      untracked(() => this.facade.load(family, templates));
    });
    afterNextRender(() => this.catalog.refresh());
  }

  protected selectFamily(family: string | null): void {
    if (!this.facade.contextLocked()) this.family.set(family);
  }
}
