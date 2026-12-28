import { CommonModule } from '@angular/common';
import {
  Component,
  ChangeDetectorRef,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
  ChangeDetectionStrategy
} from '@angular/core';

import type { FormControl } from '@angular/forms';
import { setControlValue } from '../../core/utils/form-controls';
import { ButtonModule } from 'primeng/button';
import {
  FileRemoveEvent,
  FileSelectEvent,
  FileUpload as PrimeFileUpload,
  FileUploadModule,
} from 'primeng/fileupload';
import { ImageModule } from 'primeng/image';

import { CropImageDialog } from '../crop-image-dialog/crop-image-dialog';
import {
  FileUploadCropConfig,
  FileUploadImageChange,
  FileUploadOptions,
  FileUploadSelectedImageState,
  FileUploadTexts,
} from '../../core/types/file-upload';
import {
  DEFAULT_FILE_UPLOAD_CROP_CONFIG,
  DEFAULT_FILE_UPLOAD_OPTIONS,
  DEFAULT_FILE_UPLOAD_TEXTS,
} from './file-upload.config';

function createInitialSelectedState(): FileUploadSelectedImageState {
  return {
    file: null,
    objectUrl: null,
    displayedFiles: [],
  };
}

@Component({
  selector: 'app-file-upload',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    CropImageDialog,
    FileUploadModule,
    ImageModule,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './file-upload.html',
})
export class FileUpload {
  private readonly uploader = viewChild<PrimeFileUpload>('uploader');
  private isResettingUploader = false;

  readonly fileControl = input<FormControl<File | null>>();
  readonly selectedLabel = input<string>();
  readonly texts = input<Partial<FileUploadTexts>>({});
  readonly options = input<Partial<FileUploadOptions>>({});
  readonly cropConfig = input<Partial<FileUploadCropConfig>>({});

  readonly valueChange = output<File | null>();
  readonly imageChange = output<FileUploadImageChange>();
  readonly filesSelected = output<File[]>();

  readonly selected = signal(createInitialSelectedState());
  readonly pendingFile = signal<File | undefined>(undefined);

  readonly resolvedTexts = computed<FileUploadTexts>(() => ({
    ...DEFAULT_FILE_UPLOAD_TEXTS,
    ...this.texts(),
  }));
  readonly resolvedOptions = computed<FileUploadOptions>(() => ({
    ...DEFAULT_FILE_UPLOAD_OPTIONS,
    ...this.options(),
  }));
  readonly resolvedCropConfig = computed<FileUploadCropConfig>(() => ({
    ...DEFAULT_FILE_UPLOAD_CROP_CONFIG,
    ...this.cropConfig(),
  }));
  readonly previewUrl = computed(
    () => this.selected().objectUrl ?? this.resolvedOptions().currentUrl,
  );
  readonly cropVisible = computed(
    () => this.resolvedOptions().mode === 'image' && !!this.pendingFile(),
  );
  readonly isImageMode = computed(() => this.resolvedOptions().mode === 'image');

  constructor() {
    const changeDetector = inject(ChangeDetectorRef);
    effect((cleanup) => {
      const subscription = this.fileControl()?.events.subscribe(() => changeDetector.markForCheck());
      if (subscription) cleanup(() => subscription.unsubscribe());
    });
    inject(DestroyRef).onDestroy(() => {
      this.revokeObjectUrl();
    });
  }

  onSelect(event: FileSelectEvent): void {
    const files = Array.from(event.files ?? []);

    if (!files.length) {
      return;
    }

    if (!this.isImageMode()) {
      const { clearAfterSelect } = this.resolvedOptions();
      const control = this.fileControl();
      if (control) {
        setControlValue(control, files[0]);
      } else {
        this.filesSelected.emit(clearAfterSelect ? files : [...event.currentFiles]);
      }

      if (clearAfterSelect) {
        this.uploader()?.clear();
      }

      return;
    }

    const file = files[0] ?? null;

    if (!file) {
      return;
    }

    this.pendingFile.set(file);
  }

  onRemove(event: FileRemoveEvent): void {
    if (!this.isImageMode()) {
      const files = this.uploader()?.files;
      if (files && !this.resolvedOptions().clearAfterSelect) {
        this.filesSelected.emit(files.filter((file) => file !== event.file));
      }
      return;
    }

    if (event.file === this.selected().file) {
      this.clearSelectedFile('remove');
    }
  }

  onClear(): void {
    if (this.isResettingUploader) return;
    if (this.isImageMode()) {
      this.clearSelectedFile('clear');
    } else if (!this.resolvedOptions().clearAfterSelect) {
      this.filesSelected.emit([]);
    }
  }

  onCropCancel(): void {
    this.pendingFile.set(undefined);
    this.resetPendingUploaderSelection();
  }

  onCropConfirm(file: File): void {
    this.setFile(file);
    this.pendingFile.set(undefined);
    this.uploader()?.clearInputElement();
  }

  resetSelection(): void {
    this.revokeObjectUrl();
    this.selected.set(createInitialSelectedState());
    this.pendingFile.set(undefined);
    this.resetPendingUploaderSelection();
  }

  private setFile(file: File): void {
    this.revokeObjectUrl();

    this.selected.set({
      file,
      objectUrl: URL.createObjectURL(file),
      displayedFiles: [file],
    });
    this.emitImageChange({ kind: 'select', file });
  }

  private clearSelectedFile(kind: 'remove' | 'clear'): void {
    this.resetSelection();
    this.emitImageChange({ kind });
  }

  private emitImageChange(change: FileUploadImageChange): void {
    this.valueChange.emit(change.kind === 'select' ? change.file : null);
    this.imageChange.emit(change);
  }

  private revokeObjectUrl(): void {
    const current = this.selected().objectUrl;

    if (current) {
      URL.revokeObjectURL(current);
    }
  }

  private resetPendingUploaderSelection(): void {
    const uploader = this.uploader();
    const files = this.selected().displayedFiles;

    if (!uploader) {
      return;
    }

    this.isResettingUploader = true;
    uploader.clear();
    uploader.files = [...files];
    this.isResettingUploader = false;
  }
}
