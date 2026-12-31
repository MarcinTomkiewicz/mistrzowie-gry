import {
  Component,
  computed,
  effect,
  inject,
  type ElementRef,
  input,
  output,
  viewChild,
  ChangeDetectionStrategy,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';

import { contractCatalogBindingEdit } from '../../../core/domain/client-contracts/contract-catalog-binding-edit';
import { contractConditionFields } from '../../../core/domain/client-contracts/contract-field-scope';
import {
  isContractDefaultValue,
  isNumericFieldKind,
  isTextFieldKind,
} from '../../../core/domain/client-contracts/contract-scalar';
import {
  contractFieldKindDisabled,
  contractRulesForKind,
} from '../../../core/factories/contract-field-form.factory';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ContractFieldForm } from '../../../core/types/contract-configuration-form';
import {
  CONTRACT_FIELD_KINDS,
  type ContractCatalogBinding,
  type ContractField,
  type ContractGroup,
  type ContractScope,
} from '../../../core/types/contract-template-configuration';
import { setControlEnabled } from '../../../core/utils/form-controls';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractCalculationEditor } from './contract-calculation-editor';
import { ContractConfigurationFacade } from './contract-configuration-facade';
import { ContractFieldSource } from './contract-field-source';
import { contractConditionOptions } from './contract-configuration-fields';
import { ContractTimeInput } from './contract-time-input';

@Component({
  selector: 'app-contract-field-editor',
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    CheckboxModule,
    DatePickerModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
    ContractFieldSource,
    ContractCalculationEditor,
    ContractTimeInput,
  ],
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
  private readonly nameInput =
    viewChild.required<ElementRef<HTMLInputElement>>('nameInput');
  protected readonly i18n = createAdminContractTemplatesI18n();
  private readonly facade = inject(ContractConfigurationFacade);
  private readonly toast = inject(UiToast);
  protected readonly binding = computed(() => {
    const draft = this.facade.draft();
    return draft && contractCatalogBindingEdit(draft, this.field().id);
  });
  protected readonly numericField = computed(() =>
    isNumericFieldKind(this.field().kind),
  );
  protected readonly separateClear = computed(
    () => this.numericField() || isTextFieldKind(this.field().kind),
  );
  protected readonly numericKindLocked = computed(
    () =>
      this.numericField() &&
      (this.calculationSource() || !!this.field().rules.calculation),
  );
  protected readonly kinds = computed(() =>
    CONTRACT_FIELD_KINDS.map((value) => ({
      value,
      label: this.i18n.fieldKindLabel(value),
      disabled:
        !this.binding()?.canChangeKind(value) ||
        contractFieldKindDisabled(
          this.field(),
          value,
          this.calculationSource(),
          this.optionLabelSource(),
        ),
    })),
  );
  protected readonly sources = computed(() =>
    contractConditionFields(this.scope().fields),
  );
  protected readonly sourceOptions = computed(() =>
    this.sources().map(({ id, label }) => ({
      id,
      label: this.i18n.fieldLabel(label),
    })),
  );
  protected readonly conditionOptions = computed(() =>
    contractConditionOptions(
      this.sources().find(({ id }) => id === this.field().visibleWhen?.fieldId),
      this.i18n.values(),
    ),
  );
  protected readonly canCalculate = computed(
    () => this.field().kind !== 'select' && !this.binding()?.source,
  );
  protected readonly canSetDefault = computed(
    () =>
      !this.field().rules.calculation &&
      !this.field().optionsFrom &&
      !!this.binding()?.allowDefault,
  );
  protected readonly defaultOptions = computed(() =>
    contractConditionOptions(this.field(), this.i18n.values()),
  );
  protected readonly defaultInvalid = computed(() => {
    const field = this.field();
    return (
      field.defaultValue !== undefined &&
      !isContractDefaultValue(field, field.defaultValue)
    );
  });
  protected readonly rules = computed(() =>
    contractRulesForKind(this.field().kind),
  );

  constructor() {
    effect(() => {
      const {
        label,
        kind,
        formOnly,
        required,
        calculated,
        defaultValue,
        conditionField,
        conditionValue,
        rules,
      } = this.form().controls;
      const editable = this.editable();
      const binding = this.binding();
      for (const control of [
        label,
        kind,
        formOnly,
        conditionValue,
        ...Object.values(rules.controls),
      ]) {
        setControlEnabled(control, editable);
      }
      setControlEnabled(
        required,
        editable && !this.optionLabelSource() && !!binding?.canToggleRequired,
      );
      setControlEnabled(
        calculated,
        editable &&
          this.canCalculate() &&
          this.field().defaultValue === undefined,
      );
      setControlEnabled(defaultValue, editable && this.canSetDefault());
      setControlEnabled(
        conditionField,
        editable &&
          binding?.source !== 'addonId' &&
          this.sources().length > 0 &&
          !this.optionLabelSource(),
      );
    });
  }

  focusName(): void {
    this.nameInput().nativeElement.focus();
  }

  protected changeBinding(
    source: ContractCatalogBinding['source'] | null,
  ): void {
    const draft = this.facade.draft();
    if (!draft) return;
    const candidate = this.editable() && this.binding()?.change(source);
    if (!candidate || !this.facade.applyFormConfiguration(candidate)) {
      this.facade.rollbackFormEdit(draft, this.form().controls.catalogSource);
      this.toast.danger({ summary: this.i18n.editor().dependencyConflict });
    }
  }
}
