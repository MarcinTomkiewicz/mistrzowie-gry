import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ButtonDirective } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { ItemEditorActions } from '../../../common/item-editor-actions/item-editor-actions';
import { CONFIGURATION_LIMITS } from '../../../core/configs/client-contracts.config';
import type { contractCatalogBindingEdit } from '../../../core/domain/client-contracts/contract-catalog-binding-edit';
import { selectableContractGroups } from '../../../core/domain/client-contracts/contract-field-scope';
import { findContractOption } from '../../../core/domain/client-contracts/contract-scalar';
import { createContractFieldOptionForm } from '../../../core/factories/contract-field-form.factory';
import { createContractCatalogI18n } from '../../../core/translations/contract-catalog.i18n';
import type { ContractFieldForm } from '../../../core/types/contract-configuration-form';
import type {
  ContractCatalogBinding,
  ContractField,
  ContractGroup,
  ContractScope,
} from '../../../core/types/contract-template-configuration';
import {
  moveFormArrayControl,
  setControlEnabled,
} from '../../../core/utils/form-controls';
import { ReadError } from '../../common/read-error/read-error';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';

@Component({
  selector: 'app-contract-field-source',
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    InputTextModule,
    SelectModule,
    ItemEditorActions,
    ReadError,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'flex-col-start-stretch gap-md min-w-0' },
  templateUrl: './contract-field-source.html',
})
export class ContractFieldSource {
  readonly field = input.required<ContractField>();
  readonly form = input.required<ContractFieldForm>();
  readonly groups = input.required<readonly ContractGroup[]>();
  readonly scope = input.required<ContractScope>();
  readonly editable = input.required<boolean>();
  readonly binding =
    input.required<
      NonNullable<ReturnType<typeof contractCatalogBindingEdit>>
    >();
  readonly bindingRequested = output<ContractCatalogBinding['source'] | null>();
  readonly optionRemoved = output<string>();
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly catalog = createContractCatalogI18n();
  protected readonly catalogIntent = linkedSignal({
    source: this.form,
    computation: () => false,
  });
  protected readonly catalogOptions = computed(() => {
    const content = this.catalog.state();
    if (content.status !== 'ready') return [];
    const { source, choices } = this.binding();
    const values = source ? [source, ...choices] : choices;
    return values.map((value) => ({
      value,
      label: content.sourceLabels[value],
    }));
  });
  protected readonly limits = CONFIGURATION_LIMITS;
  protected readonly optionGroups = computed(() =>
    selectableContractGroups(this.groups(), this.scope()),
  );
  protected readonly optionLabels = computed(
    () =>
      this.optionGroups().find(
        ({ id }) => id === this.field().optionsFrom?.groupId,
      )?.labels ?? [],
  );

  constructor() {
    effect((onCleanup) => {
      const { catalogSource } = this.form().controls;
      const subscription = catalogSource.valueChanges.subscribe((source) => {
        if (source !== null && source !== this.binding().source) {
          this.bindingRequested.emit(source);
        }
      });
      onCleanup(() => subscription.unsubscribe());
    });
    effect(() => {
      const field = this.field();
      const { catalogSource, optionGroup, optionLabel, options } =
        this.form().controls;
      const editable = this.editable();
      setControlEnabled(
        catalogSource,
        editable && this.binding().choices.length > 0,
      );
      setControlEnabled(
        optionGroup,
        editable &&
          !this.binding().source &&
          !field.options.length &&
          field.defaultValue === undefined,
      );
      setControlEnabled(optionLabel, editable && !!field.optionsFrom);
      for (const option of options.controls)
        setControlEnabled(option.controls.label, editable);
    });
  }

  protected useManualEntry(): void {
    this.catalogIntent.set(false);
    if (this.binding().source) this.bindingRequested.emit(null);
  }

  protected addOption(): void {
    const field = this.field();
    if (
      !this.editable() ||
      this.binding().dynamic ||
      field.optionsFrom ||
      field.options.length >= this.limits.options
    )
      return;
    let sequence = field.options.length + 1;
    while (findContractOption(field, 'option_' + sequence)) sequence++;
    this.form().controls.options.push(
      createContractFieldOptionForm({ value: 'option_' + sequence, label: '' }),
    );
  }

  protected moveOption(index: number, delta: number): void {
    const options = this.form().controls.options;
    const destination = index + delta;
    if (
      this.editable() &&
      index >= 0 &&
      index < options.length &&
      destination >= 0 &&
      destination < options.length
    ) {
      moveFormArrayControl(options, index, destination);
    }
  }
}
