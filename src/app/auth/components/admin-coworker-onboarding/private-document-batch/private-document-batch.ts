import { PDF_UPLOAD_OPTIONS } from '../../../../core/configs/pdf-upload.config';
import { COWORKER_DOCUMENT_MAX_FILE_SIZE } from '../../../../core/configs/coworker-document.config';
import { Component, computed, input, output, ChangeDetectionStrategy } from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { IftaLabelModule } from 'primeng/iftalabel';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import {
  DEFAULT_COWORKER_DOCUMENT_CATEGORY,
} from '../../../../core/configs/coworker-onboarding.config';
import type {
  IAdminCoworkerDocumentCategory,
  IAdminPrivateDocumentUpload,
} from '../../../../core/interfaces/i-admin-coworker-onboarding';
import { createCoworkerOnboardingI18n } from '../../../../core/translations/coworker-onboarding.i18n';
import {
  COWORKER_DOCUMENT_REQUIRED_ACTIONS,
  type CoworkerDocumentRequiredAction,
} from '../../../../core/types/coworker-onboarding';
import type { PrivateDocumentRowForm } from '../../../../core/types/private-document-row-form';
import { FileUpload } from '../../../../common/file-upload/file-upload';
import { PdfThumbnail } from '../../../../common/pdf-thumbnail/pdf-thumbnail';

@Component({
  selector: 'app-private-document-batch',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    IftaLabelModule,
    InputTextModule,
    SelectModule,
    FileUpload,
    PdfThumbnail,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './private-document-batch.html',
})
export class PrivateDocumentBatch {
  readonly busy = input(false);
  readonly categories = input.required<IAdminCoworkerDocumentCategory[]>();
  readonly upload = output<readonly IAdminPrivateDocumentUpload[]>();

  protected readonly i18n = createCoworkerOnboardingI18n();
  protected readonly rows = new FormArray<PrivateDocumentRowForm>([
    this.createRow(),
  ]);
  protected readonly form = new FormGroup({ documents: this.rows });
  protected readonly uploadOptions = computed(() => ({
    ...PDF_UPLOAD_OPTIONS,
    maxFileSize: COWORKER_DOCUMENT_MAX_FILE_SIZE,
    clearAfterSelect: false,
    disabled: this.busy(),
  }));
  protected readonly uploadTexts = computed(() => ({
    ...this.i18n.fileUploadTexts(),
    clearLabel: this.i18n.commonActions().clear,
  }));
  protected readonly presetOptions = computed(() => [
    {
      value: null,
      label: this.i18n.fields().noPreset,
      title: '',
    },
    {
      value: 'contract',
      label: this.i18n.upload().contractPreset,
      title: this.i18n.upload().contractPreset,
    },
    {
      value: 'annex',
      label: this.i18n.upload().annexPreset,
      title: this.i18n.upload().annexPreset,
    },
    {
      value: 'protocol',
      label: this.i18n.upload().protocolPreset,
      title: this.i18n.upload().protocolPreset,
    },
  ]);
  protected readonly actionOptions = computed(() =>
    COWORKER_DOCUMENT_REQUIRED_ACTIONS.map((value) => ({
      value,
      label: this.i18n.statuses().requiredAction[value],
    })),
  );
  protected readonly categoryKeys = computed(() =>
    new Set(this.categories().map(({ category_key }) => category_key)),
  );

  protected addRow(): void {
    this.rows.push(this.createRow());
  }

  protected removeRow(index: number): void {
    this.rows.removeAt(index);
  }

  protected applyPreset(index: number): void {
    const row = this.rows.at(index);
    const preset = this.presetOptions().find(
      ({ value }) => value === row.controls.preset.value,
    );

    if (preset?.value) {
      row.controls.title.setValue(preset.title);
    }
  }

  protected selectFile(index: number, files: readonly File[]): void {
    this.rows.at(index).controls.file.setValue(files[0] ?? null);
  }

  protected submit(): void {
    this.rows.markAllAsTouched();

    if (this.busy() || this.rows.invalid) {
      return;
    }

    const documents: IAdminPrivateDocumentUpload[] = [];

    for (const row of this.rows.controls) {
      const value = row.getRawValue();

      if (!value.file || !this.categoryKeys().has(value.category)) {
        return;
      }

      documents.push({
        title: value.title,
        required_action: value.required_action,
        category: value.category,
        file: value.file,
      });
    }

    this.upload.emit(documents);
  }

  reset(): void {
    this.rows.clear();
    this.rows.push(this.createRow());
  }

  private createRow(): PrivateDocumentRowForm {
    return new FormGroup({
      preset: new FormControl<string | null>(null),
      title: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      required_action: new FormControl<CoworkerDocumentRequiredAction>('acknowledge', {
        nonNullable: true,
      }),
      category: new FormControl<string>(DEFAULT_COWORKER_DOCUMENT_CATEGORY, { nonNullable: true }),
      file: new FormControl<File | null>(null, Validators.required),
    });
  }
}
