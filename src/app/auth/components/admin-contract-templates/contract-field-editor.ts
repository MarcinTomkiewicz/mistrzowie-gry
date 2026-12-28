import { Component, computed, effect, type ElementRef, input, output, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';

import { ItemEditorActions } from '../../../common/item-editor-actions/item-editor-actions';
import { CONFIGURATION_LIMITS } from '../../../core/configs/client-contracts.config';
import { contractConditionFields, selectableContractGroups } from '../../../core/domain/client-contracts/contract-field-scope';
import { findContractOption, isContractDefaultValue, isNumericFieldKind, isTextFieldKind } from '../../../core/domain/client-contracts/contract-scalar';
import { createContractFieldOptionForm, type ContractFieldForm } from '../../../core/factories/contract-field-form.factory';
import {
  CONTRACT_FIELD_KINDS, type ContractField,
  type ContractGroup, type ContractScope,
} from '../../../core/types/contract-template-configuration';
import { moveFormArrayControl, setControlEnabled } from '../../../core/utils/form-controls';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractCalculationEditor } from './contract-calculation-editor';
import { contractConditionOptions, contractFieldKindDisabled, contractRulesForKind } from './contract-configuration-fields';
import { ContractTimeInput } from './contract-time-input';

@Component({
  selector: 'app-contract-field-editor',
  imports: [ReactiveFormsModule, ButtonModule, CheckboxModule, DatePickerModule, InputNumberModule, InputTextModule, SelectModule, TextareaModule, ItemEditorActions,
    ContractCalculationEditor, ContractTimeInput],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-field-editor.html',
})
export class ContractFieldEditor {
  readonly field = input.required<ContractField>();
  readonly scope = input.required<ContractScope>();
  readonly groups = input.required<readonly ContractGroup[]>();
  readonly calculationSource = input(false);
  readonly optionLabelSource = input(false);
  readonly editable = input(true);
  readonly form = input.required<ContractFieldForm>();
  readonly optionRemoved = output<string>();
  readonly defaultTime = viewChild(ContractTimeInput);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly limits = CONFIGURATION_LIMITS;
  protected readonly numericField = computed(() => isNumericFieldKind(this.field().kind));
  protected readonly separateClear = computed(() => this.numericField() || isTextFieldKind(this.field().kind));
  protected readonly numericKindLocked = computed(() => this.numericField() && (this.calculationSource() || !!this.field().rules.calculation));
  protected readonly kinds = computed(() => CONTRACT_FIELD_KINDS.map((value) => ({
    value, label: this.i18n.fieldKindLabel(value),
    disabled: contractFieldKindDisabled(this.field(), value, this.calculationSource(), this.optionLabelSource()),
  })));
  protected readonly sources = computed(() => contractConditionFields(this.scope().fields));
  protected readonly sourceOptions = computed(() => this.sources().map(({ id, label }) => ({ id, label: this.i18n.fieldLabel(label) })));
  protected readonly conditionOptions = computed(() => contractConditionOptions(
    this.sources().find(({ id }) => id === this.field().visibleWhen?.fieldId), this.i18n.values(),
  ));
  protected readonly optionGroups = computed(() => selectableContractGroups(this.groups(), this.scope()));
  protected readonly optionLabels = computed(() =>
    this.optionGroups().find(({ id }) => id === this.field().optionsFrom?.groupId)?.labels ?? []);
  protected readonly canCalculate = computed(() => this.field().kind !== 'select');
  protected readonly defaultOptions = computed(() => contractConditionOptions(this.field(), this.i18n.values()));
  protected readonly defaultInvalid = computed(() => {
    const field = this.field();
    return field.defaultValue !== undefined && !isContractDefaultValue(field, field.defaultValue);
  });
  protected readonly rules = computed(() => contractRulesForKind(this.field().kind));

  constructor() {
    effect(() => {
      const field = this.field();
      const { label, kind, formOnly, required, calculated, defaultValue, conditionField, conditionValue,
        optionGroup, optionLabel, options, rules } = this.form().controls;
      const editable = this.editable();
      for (const control of [label, kind, formOnly, conditionValue, optionLabel,
        ...Object.values(rules.controls), ...options.controls.map((option) => option.controls.label)]) {
        setControlEnabled(control, editable);
      }
      setControlEnabled(required, editable && !this.optionLabelSource());
      setControlEnabled(calculated, editable && field.defaultValue === undefined);
      setControlEnabled(defaultValue, editable && !field.rules.calculation && !field.optionsFrom);
      setControlEnabled(conditionField, editable && this.sources().length > 0 && !this.optionLabelSource());
      setControlEnabled(optionGroup, editable && !field.options.length && field.defaultValue === undefined);
    });
  }

  focusName(): void {
    this.nameInput().nativeElement.focus();
  }

  protected addOption(): void {
    const field = this.field();
    if (!this.editable() || field.optionsFrom || field.options.length >= this.limits.options) return;
    let sequence = field.options.length + 1;
    while (findContractOption(field, 'option_' + sequence)) sequence++;
    this.form().controls.options.push(createContractFieldOptionForm({ value: 'option_' + sequence, label: '' }));
  }

  protected moveOption(index: number, delta: number): void {
    const options = this.form().controls.options;
    const destination = index + delta;
    if (this.editable() && index >= 0 && index < options.length && destination >= 0 && destination < options.length) {
      moveFormArrayControl(options, index, destination);
    }
  }
}
