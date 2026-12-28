import { Component, computed, effect, input, output, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { IftaLabelModule } from 'primeng/iftalabel';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';

import {
  changeCommercialConstantDurationUnit,
  changeCommercialConstantValueType,
  createCommercialConstantEditorForm,
  mapCommercialConstantEditorForm,
  resetCommercialConstantEditorForm,
  setCommercialConstantEditorAccess,
} from '../../../../core/factories/commercial-constant-editor-form.factory';
import type { ISelectOption } from '../../../../core/interfaces/i-select-option';
import {
  COMMERCIAL_CONSTANT_VALUE_TYPES,
  type CommercialConstantAdminItem,
} from '../../../../core/types/commercial-constant-admin';
import type {
  CommercialConstantDurationUnit,
  CommercialConstantEditorSave,
} from '../../../../core/types/commercial-constant-editor-form';
import { createAdminCommercialConstantsI18n } from '../admin-commercial-constants.i18n';

@Component({
  selector: 'app-commercial-constant-editor',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    IftaLabelModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    SelectButtonModule,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-constant-editor.html',
})
export class CommercialConstantEditor {
  readonly visible = input(false);
  readonly constant = input<CommercialConstantAdminItem | null>(null);
  readonly saving = input(false);
  readonly errorDetail = input<string | null>(null);

  readonly visibleChange = output<boolean>();
  readonly save = output<CommercialConstantEditorSave>();

  protected readonly i18n = createAdminCommercialConstantsI18n();
  protected readonly form = createCommercialConstantEditorForm();
  protected readonly isEditing = computed(() => this.constant() !== null);
  protected readonly valueTypeOptions = computed(() => {
    const labels = this.i18n.valueType();

    return COMMERCIAL_CONSTANT_VALUE_TYPES.map((value) => ({
      value,
      label:
        value === 'duration'
          ? this.i18n.commonLabels().duration
          : labels[value],
    }));
  });

  protected readonly durationUnits = computed(() => {
    const { hours, minutes } = this.i18n.durationUnit();
    return [
      { value: 'hours', label: hours },
      { value: 'minutes', label: minutes },
    ] satisfies ISelectOption<CommercialConstantDurationUnit>[];
  });

  constructor() {
    this.form.controls.valueType.valueChanges.pipe(takeUntilDestroyed()).subscribe(() =>
      changeCommercialConstantValueType(this.form),
    );
    this.form.controls.durationUnit.valueChanges.pipe(takeUntilDestroyed()).subscribe(unit =>
      changeCommercialConstantDurationUnit(this.form, unit),
    );

    effect(() => {
      if (this.visible()) resetCommercialConstantEditorForm(this.form, this.constant());
    });
    effect(() => setCommercialConstantEditorAccess(this.form, this.constant(), this.saving()));
  }

  protected onVisibleChange(visible: boolean): void {
    if (!visible && !this.saving()) {
      this.visibleChange.emit(false);
    }
  }

  protected submit(): void {
    if (this.saving()) return;
    if (!this.form.valid) {
      this.form.markAllAsTouched();
      return;
    }

    this.save.emit({
      constantId: this.constant()?.id ?? null,
      payload: mapCommercialConstantEditorForm(this.form),
    });
  }
}
