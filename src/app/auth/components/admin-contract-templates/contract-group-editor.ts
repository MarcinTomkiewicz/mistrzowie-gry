import { Component, effect, type ElementRef, input, output, viewChildren, ChangeDetectionStrategy } from '@angular/core';
import { type FormArray, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';

import { CONFIGURATION_LIMITS } from '../../../core/configs/client-contracts.config';
import type { ContractGroupForm } from '../../../core/factories/contract-configuration-form.factory';
import type { ContractGroup } from '../../../core/types/contract-template-configuration';
import { setControlEnabled } from '../../../core/utils/form-controls';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractEditorBlock } from './contract-editor-block';

@Component({
  selector: 'app-contract-group-editor',
  imports: [ReactiveFormsModule, ContractEditorBlock, ButtonModule, InputNumberModule, InputTextModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-group-editor.html',
})
export class ContractGroupEditor {
  readonly groups = input.required<readonly ContractGroup[]>();
  readonly editable = input(false);
  readonly fieldLimit = input(false);
  readonly added = output<void>();
  readonly forms = input.required<FormArray<ContractGroupForm>>();
  readonly removed = output<ContractGroup>();
  readonly fieldAdded = output<string>();

  private readonly names = viewChildren<ElementRef<HTMLInputElement>>('groupName');
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly limits = CONFIGURATION_LIMITS;

  constructor() {
    effect(() => {
      this.groups();
      const editable = this.editable();
      for (const { controls: { label, minRows, maxRows } } of this.forms().controls) {
        for (const control of [label, minRows, maxRows]) setControlEnabled(control, editable);
      }
    });
  }

  focusGroup(id: string): void {
    const index = this.groups().findIndex((group) => group.id === id);
    this.names()[index]?.nativeElement.focus();
  }
}
