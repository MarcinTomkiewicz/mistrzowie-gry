import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';

import { ItemEditorActions } from '../../../common/item-editor-actions/item-editor-actions';
import { contractSubmission, resolveContractValues } from '../../../core/domain/client-contracts/contract-values';
import { createContractRowForm, createContractValuesForm, resolveContractFormValues, syncContractValuesForm } from '../../../core/factories/contract-values-form.factory';
import { Platform } from '../../../core/services/platform/platform';
import type { ContractField, ContractGroup, ContractTemplateConfiguration, ContractValues } from '../../../core/types/contract-template-configuration';
import { moveFormArrayControl } from '../../../core/utils/form-controls';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractValueFields } from './contract-value-fields';

const emptyConfiguration = { pages: [], fields: [], placements: [] } satisfies ContractTemplateConfiguration;
type ValueSection = { key: string; fields: ContractField[]; group?: ContractGroup };

@Component({
  selector: 'app-contract-values-form',
  imports: [ReactiveFormsModule, ButtonModule, ContractValueFields, ItemEditorActions],
  templateUrl: './contract-values-form.html',
})
export class ContractValuesForm {
  readonly configuration = input.required<ContractTemplateConfiguration>();
  readonly busy = input(false);
  readonly formId = input('');
  readonly submitLabel = input<string | null>(null);
  readonly valuesChange = output<void>();
  readonly submitted = output<ContractValues>();

  private readonly platform = inject(Platform);
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly sections = computed(() => {
    const configuration = this.configuration();
    const groups = new Map(configuration.groups?.map((group) => [group.id, group]));
    const sections: ValueSection[] = [];
    for (const field of configuration.fields) {
      const group = field.groupId === undefined ? undefined : groups.get(field.groupId);
      const previous = sections.at(-1);
      if (previous && previous.group === group) previous.fields.push(field);
      else sections.push({ key: group?.id ?? field.id, fields: [field], group });
    }
    return sections;
  });
  protected readonly form = signal(createContractValuesForm(emptyConfiguration, () => []));
  protected readonly resolved = signal(resolveContractValues(emptyConfiguration, {}));

  protected readonly incompleteRows = computed(() => new Set(this.resolved().issues.flatMap((issue) =>
    issue.kind === 'group' && issue.code === 'incomplete-row' ? [issue.groupId + '/' + issue.ordinal] : [])));

  constructor() {
    effect((cleanup) => {
      const configuration = this.configuration();
      if (!this.platform.isBrowser) return;
      const form = createContractValuesForm(configuration, (group) => Array.from(
        { length: group.minRows }, () => this.newRow(configuration, group),
      ));
      const sync = () => this.resolved.set(syncContractValuesForm(form, configuration));
      this.form.set(form);
      sync();
      const subscription = form.valueChanges.subscribe(() => {
        sync();
        this.valuesChange.emit();
      });
      cleanup(() => subscription.unsubscribe());
    });
  }

  protected addRow(group: ContractGroup): void {
    const rows = this.form().controls.groups.controls[group.id];
    if (this.platform.isBrowser && rows.length < group.maxRows) rows.push(this.newRow(this.configuration(), group));
  }

  protected removeRow(group: ContractGroup, index: number): void {
    const rows = this.form().controls.groups.controls[group.id];
    if (rows.length > group.minRows) rows.removeAt(index);
  }

  protected moveRow(group: ContractGroup, index: number, direction: -1 | 1): void {
    const rows = this.form().controls.groups.controls[group.id];
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    moveFormArrayControl(rows, index, target);
  }

  protected submit(): void {
    if (this.busy()) return;
    const form = this.form();
    const configuration = this.configuration();
    syncContractValuesForm(form, configuration);
    form.markAllAsTouched();
    form.updateValueAndValidity({ emitEvent: false });
    const values = resolveContractFormValues(form, configuration);
    this.resolved.set(values);
    if (form.valid) this.submitted.emit(contractSubmission(values));
  }

  private newRow(configuration: ContractTemplateConfiguration, group: ContractGroup) {
    return createContractRowForm(crypto.randomUUID(), configuration.fields.filter(({ groupId }) => groupId === group.id));
  }
}
