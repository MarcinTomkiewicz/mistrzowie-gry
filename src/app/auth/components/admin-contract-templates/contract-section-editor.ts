import { Component, computed, type ElementRef, inject, input, viewChild, viewChildren, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { CONFIGURATION_LIMITS } from '../../../core/configs/client-contracts.config';
import { createContractSectionForm } from '../../../core/factories/contract-form-sections.factory';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractEditorBlock } from './contract-editor-block';
import { ContractConfigurationFacade } from './contract-configuration-facade';
import type { ContractFieldIndex } from './contract-configuration-fields';

@Component({
  selector: 'app-contract-section-editor',
  imports: [ReactiveFormsModule, ContractEditorBlock, ButtonModule, InputTextModule, SelectModule],
  templateUrl: './contract-section-editor.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'd-contents' },
})
export class ContractSectionEditor {
  readonly fieldsById = input.required<ContractFieldIndex>();
  protected readonly facade = inject(ContractConfigurationFacade);
  protected readonly sections = this.facade.sections;
  protected readonly i18n = createAdminContractTemplatesI18n();
  private readonly block = viewChild.required(ContractEditorBlock);
  private readonly titles = viewChildren<ElementRef<HTMLInputElement>>('sectionTitle');
  protected readonly rows = this.sections.form.controls.sections;
  protected readonly options = computed(() => Array.from(this.fieldsById().values())
    .filter(({ field }) => field.groupId === undefined)
    .map(({ field, label }) => ({ id: field.id, label })));
  readonly starts = computed(() => new Map(this.sections.draft().map(({ startFieldId }, index) => [startFieldId, index])));

  protected startsOnGlobalField(id: string): boolean {
    const field = this.fieldsById().get(id);
    return !!field && field.field.groupId === undefined;
  }

  start(fieldId: string): void {
    const current = this.fieldsById().get(fieldId);
    if (!this.facade.canEditSections() || !current || current.field.groupId !== undefined) return;
    let index = this.starts().get(fieldId);
    if (index === undefined) {
      if (this.rows.length >= CONFIGURATION_LIMITS.fields) return;
      const fields = this.fieldsById();
      const next = this.sections.draft().findIndex(({ startFieldId }) => {
        const entry = fields.get(startFieldId);
        return entry && entry.position > current.position;
      });
      index = next === -1 ? this.rows.length : next;
      this.rows.insert(index, createContractSectionForm({ startFieldId: fieldId, title: '' }));
      this.rows.markAsDirty();
    }
    const row = this.rows.at(index);
    this.block().reveal(() => this.titles()[this.rows.controls.indexOf(row)]?.nativeElement.focus());
  }

  protected remove(index?: number): void {
    if (!this.facade.canEditSections()) return;
    if (index === undefined) this.rows.clear();
    else this.rows.removeAt(index);
    this.rows.markAsDirty();
  }
}
