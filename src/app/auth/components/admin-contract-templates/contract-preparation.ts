import { ReadError } from '../../common/read-error/read-error';
import { Component, afterNextRender, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { IftaLabelModule } from 'primeng/iftalabel';
import { SelectModule } from 'primeng/select';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { setControlEnabled } from '../../../core/utils/form-controls';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractGeneratedPdf } from './contract-generated-pdf';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractTemplatesFacade } from './contract-templates-facade';
import { ContractValuesForm } from './contract-values-form';

@Component({
  selector: 'app-contract-preparation',
  imports: [ReactiveFormsModule, ReadError, IftaLabelModule, SelectModule, LoadingOverlay, ContractValuesForm, ContractGeneratedPdf],
  templateUrl: './contract-preparation.html',
})
export class ContractPreparation {
  protected readonly facade = inject(ContractPreparationFacade);
  protected readonly catalog = inject(ContractTemplatesFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly family = new FormControl<string | null>(null);
  private readonly selectedFamily = toSignal(this.family.valueChanges, { initialValue: this.family.value });

  constructor() {
    effect(() => setControlEnabled(this.family, !this.catalog.loading() && !this.facade.contextLocked()));
    effect(() => {
      const family = this.selectedFamily();
      const templates = this.catalog.loading() || this.catalog.loadFailed() ? null : this.catalog.templates();
      untracked(() => this.facade.load(family, templates));
    });
    afterNextRender(() => this.catalog.refresh());
  }

}
