import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { ItemEditorActions } from '../../../common/item-editor-actions/item-editor-actions';
import { CONFIGURATION_LIMITS } from '../../../core/configs/client-contracts.config';
import { findContractOption, isNumericFieldKind, isTextFieldKind } from '../../../core/domain/client-contracts/contract-template-validation';
import {
  CONTRACT_FIELD_KINDS, type ContractCalculation, type ContractField, type ContractFieldKind,
  type ContractNumericRule, type ContractVisibility,
} from '../../../core/types/contract-template-configuration';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractCalculationEditor } from './contract-calculation-editor';
import { contractConditionOptions } from './contract-configuration-fields';

@Component({
  selector: 'app-contract-field-editor',
  imports: [FormsModule, ButtonModule, CheckboxModule, InputNumberModule, InputTextModule, SelectModule, ItemEditorActions,
    ContractCalculationEditor],
  templateUrl: './contract-field-editor.html',
})
export class ContractFieldEditor {
  readonly field = input.required<ContractField>();
  readonly earlier = input.required<readonly ContractField[]>();
  readonly calculationSource = input(false);
  readonly editable = input(true);
  readonly changed = output<ContractField>();
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly limits = CONFIGURATION_LIMITS;
  protected readonly numericField = computed(() => isNumericFieldKind(this.field().kind));
  protected readonly numericKindLocked = computed(() => this.calculationSource() || !!this.field().rules.calculation);
  protected readonly kinds = computed(() => CONTRACT_FIELD_KINDS.map((value) => ({
    value, label: this.i18n.fieldKindLabel(value),
    disabled: this.numericKindLocked() && !isNumericFieldKind(value),
  })));
  protected readonly sources = computed(() => this.earlier().filter((field) =>
    field.kind === 'checkbox' || (field.kind === 'select' && field.options.length > 0)));
  protected readonly sourceOptions = computed(() => this.sources().map(({ id, label }) => ({ id, label: this.i18n.fieldLabel(label) })));
  protected readonly conditionOptions = computed(() => contractConditionOptions(
    this.sources().find(({ id }) => id === this.field().visibleWhen?.fieldId), this.i18n.values(),
  ));
  protected readonly rules = computed((): ContractNumericRule[] => {
    const kind = this.field().kind;
    if (isTextFieldKind(kind)) return ['minLength', 'maxLength'];
    if (kind === 'integer') return ['min', 'max'];
    return kind === 'decimal' ? ['min', 'max', 'decimalPlaces'] : [];
  });

  protected patch(patch: Partial<ContractField>): void {
    if (this.editable()) this.changed.emit({ ...this.field(), ...patch });
  }

  protected toggleFormOnly(event: Event): void {
    // Keep the checkbox at its accepted value until the parent applies the change.
    event.preventDefault();
    this.patch({ formOnly: !this.field().formOnly });
  }

  protected setKind(kind: ContractFieldKind): void {
    if (this.numericKindLocked() && !isNumericFieldKind(kind)) return;
    const { calculation } = this.field().rules;
    this.patch({ kind, options: [], rules: {
      ...(kind === 'decimal' ? { decimalPlaces: 2 } : {}),
      ...(calculation ? { calculation } : {}),
    } });
  }

  protected setRule(key: ContractNumericRule, value: number | null): void {
    const rules = { ...this.field().rules };
    if (value === null) delete rules[key];
    else rules[key] = value;
    this.patch({ rules });
  }

  protected toggleCalculation(enabled: boolean): void {
    this.setCalculation(enabled ? this.field().rules.calculation ?? { kind: 'constant', value: '0' } : undefined);
  }

  protected setCalculation(calculation: ContractCalculation | undefined): void {
    const rules = { ...this.field().rules };
    if (calculation) rules.calculation = calculation;
    else delete rules.calculation;
    this.patch({ rules });
  }

  protected condition(fieldId: string | null): void {
    const source = this.sources().find(({ id }) => id === fieldId);
    this.patch({ visibleWhen: source ? {
      fieldId: source.id, equals: source.kind === 'checkbox' ? true : source.options[0].value,
    } : null });
  }

  protected conditionValue(equals: ContractVisibility['equals']): void {
    const source = this.field().visibleWhen;
    if (source) this.patch({ visibleWhen: { ...source, equals } });
  }

  protected addOption(): void {
    const options = this.field().options;
    let sequence = options.length + 1;
    while (findContractOption(this.field(), 'option_' + sequence)) sequence++;
    this.patch({ options: [...options, { value: 'option_' + sequence, label: '' }] });
  }

  protected optionLabel(index: number, label: string): void {
    this.patch({ options: this.field().options.map((item, position) => position === index ? { ...item, label } : item) });
  }

  protected moveOption(index: number, delta: number): void {
    const options = [...this.field().options];
    const [item] = options.splice(index, 1);
    options.splice(index + delta, 0, item);
    this.patch({ options });
  }

  protected removeOption(index: number): void {
    this.patch({ options: this.field().options.filter((_, position) => position !== index) });
  }
}
