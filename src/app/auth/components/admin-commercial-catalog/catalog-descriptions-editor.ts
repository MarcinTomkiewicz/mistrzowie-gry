import { ChangeDetectorRef, Component, computed, DestroyRef, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type FormArray, ReactiveFormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';

import { RichContentEditor } from '../../../common/rich-content-editor/rich-content-editor';
import {
  createCatalogDescriptionForm, type CatalogDescriptionForm,
} from '../../../core/factories/commercial-catalog/catalog-description-form';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import type { CatalogDescription } from '../../../core/types/commercial-catalog';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-descriptions-editor',
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, RichContentEditor],
  templateUrl: './catalog-descriptions-editor.html',
})
export class CatalogDescriptionsEditor {
  readonly descriptions = input.required<FormArray<CatalogDescriptionForm>>();
  readonly savedDescriptions = input.required<readonly CatalogDescription[]>();

  private readonly confirm = inject(UiConfirm);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly savedIds = computed(() => new Set(this.savedDescriptions().map(({ id }) => id)));

  protected add(): void {
    const descriptions = this.descriptions();
    if (descriptions.disabled) return;

    descriptions.push(createCatalogDescriptionForm());
    descriptions.markAsDirty();
  }

  protected withdraw(description: CatalogDescriptionForm): void {
    const descriptions = this.descriptions();
    const index = descriptions.controls.indexOf(description);
    const { id, name, archived } = description.controls;
    if (index < 0 || descriptions.disabled || archived.value) return;

    if (!this.savedIds().has(id.value)) {
      descriptions.removeAt(index);
      descriptions.markAsDirty();
      return;
    }

    if (description.invalid) return;

    const actions = this.i18n.actions();
    this.confirm.modalDecision({
      header: actions.archive,
      message: this.i18n.copy().descriptions.archiveConfirm.replace('{{name}}', () => name.value.trim()),
      acceptLabel: actions.archive,
      rejectLabel: actions.cancel,
      acceptSeverity: 'danger',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((accepted) => {
      if (!accepted || this.descriptions() !== descriptions || descriptions.disabled) return;

      archived.setValue(true);
      archived.markAsDirty();
      this.changeDetector.markForCheck();
    });
  }
}
