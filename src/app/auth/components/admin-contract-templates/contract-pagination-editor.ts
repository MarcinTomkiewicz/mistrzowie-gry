import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, output, ChangeDetectionStrategy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { CONFIGURATION_LIMITS } from '../../../core/configs/client-contracts.config';
import { createContractPaginationForm, readContractPaginationForm } from '../../../core/factories/contract-pagination-form.factory';
import type { ContractLayout, ContractTemplateConfiguration } from '../../../core/types/contract-template-configuration';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';

@Component({
  selector: 'app-contract-pagination-editor',
  imports: [ReactiveFormsModule, NgTemplateOutlet, DialogModule, ButtonModule, CheckboxModule, InputNumberModule, InputTextModule, SelectModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-pagination-editor.html',
})
export class ContractPaginationEditor {
  readonly configuration = input.required<ContractTemplateConfiguration>();
  readonly saved = output<ContractLayout | undefined>();
  readonly closed = output<void>();

  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly limits = CONFIGURATION_LIMITS;
  protected readonly form = computed(() => createContractPaginationForm(this.configuration()));
  protected readonly pageIndex = new FormControl(0, { nonNullable: true });
  private readonly selected = toSignal(this.pageIndex.valueChanges, { initialValue: this.pageIndex.value });
  protected readonly frame = computed(() => this.form().controls.pages.at(this.selected()));
  protected readonly pages = computed(() => this.configuration().pages.map((_, index) => ({ index, label: String(index + 1) })));
  protected readonly groups = computed(() => this.configuration().groups ?? []);
  protected readonly alignments = computed(() => [
    { value: 'left', label: this.i18n.layout().left },
    { value: 'center', label: this.i18n.layout().center },
    { value: 'right', label: this.i18n.layout().right },
  ]);

  protected save(): void {
    const form = this.form();
    form.markAllAsTouched();
    if (form.valid) this.saved.emit(readContractPaginationForm(form));
  }
}
