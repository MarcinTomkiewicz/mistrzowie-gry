import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, inject, Injector, input, linkedSignal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { type FormArray, ReactiveFormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { switchMap } from 'rxjs';

import { RichContentEditor } from '../../../common/rich-content-editor/rich-content-editor';
import { STATUS_BADGE_CLASS } from '../../../core/configs/badge-class.config';
import { findDuplicateActiveCatalogNameIndex } from '../../../core/domain/commercial-catalog/catalog-names';
import {
  createCatalogDescriptionForm, type CatalogDescriptionForm,
} from '../../../core/factories/commercial-catalog/catalog-description-form';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { createCommonRichContentEditorI18n } from '../../../core/translations/common.i18n';
import type { CatalogDescription, CatalogDescriptionDefinition } from '../../../core/types/commercial-catalog';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-descriptions-editor',
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, SelectModule, TableModule, ResponsiveTableCell, RichContentEditor],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-descriptions-editor.html',
})
export class CatalogDescriptionsEditor {
  readonly descriptions = input.required<FormArray<CatalogDescriptionForm>>();
  readonly definitions = input.required<readonly CatalogDescriptionDefinition[]>();
  readonly savedDescriptions = input.required<readonly CatalogDescription[]>();

  private readonly confirm = inject(UiConfirm);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly descriptionEvents = toSignal(toObservable(this.descriptions).pipe(
    switchMap((descriptions) => descriptions.events),
  ));
  private readonly expandedDescription = linkedSignal<FormArray<CatalogDescriptionForm>, string | null>({
    source: this.descriptions,
    computation: () => null,
  });

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly richContent = createCommonRichContentEditorI18n();
  protected readonly badgeClass = STATUS_BADGE_CLASS;
  protected readonly definitionOptions = computed(() => this.definitions().filter(({ data }) => !data.archived)
    .sort((a, b) => a.data.position - b.data.position || a.id.localeCompare(b.id))
    .map(({ id, data }) => ({ label: data.name, value: id })));
  protected readonly savedIds = computed(() => new Set(this.savedDescriptions().map(({ id }) => id)));
  protected readonly rows = computed(() => {
    this.descriptionEvents();
    const descriptions = this.descriptions();
    const duplicateIndex = descriptions.hasError('duplicateCatalogDescriptionNames')
      ? findDuplicateActiveCatalogNameIndex(descriptions.getRawValue())
      : -1;

    return descriptions.controls.map((entry, index) => ({
      id: entry.controls.id.value,
      entry,
      duplicateName: index === duplicateIndex,
      duplicateDefinition: descriptions.getError('duplicateCatalogDefinition') === index,
    }));
  });
  protected readonly trackRow = (_index: number, row: { id: string }) => row.id;
  protected readonly expandedRowKeys = computed<Record<string, boolean>>(() => {
    const id = this.expandedDescription();
    return id === null ? {} : { [id]: true };
  });

  revealInvalidDescription(): void {
    const rows = this.rows();
    const row = rows.find(({ entry }) => !entry.controls.archived.value && entry.invalid)
      ?? rows.find(({ duplicateName, duplicateDefinition }) => duplicateName || duplicateDefinition);
    if (row) this.openAndFocus(row.id, row.duplicateDefinition && row.entry.valid ? 'definition' : 'name');
  }

  protected controlId(id: string): string {
    return 'catalog-description-' + id;
  }

  protected expand(id: string): void {
    this.expandedDescription.set(id);
  }

  protected collapse(id: string): void {
    if (this.expandedDescription() === id) this.expandedDescription.set(null);
  }

  protected add(): void {
    const descriptions = this.descriptions();
    if (descriptions.disabled) return;

    const entry = createCatalogDescriptionForm();
    descriptions.push(entry);
    descriptions.markAsDirty();
    this.openAndFocus(entry.controls.id.value, 'name');
  }

  protected withdraw(description: CatalogDescriptionForm): void {
    const descriptions = this.descriptions();
    const index = descriptions.controls.indexOf(description);
    const { id, name, archived } = description.controls;
    if (index < 0 || descriptions.disabled || archived.value) return;

    if (!this.savedIds().has(id.value)) {
      this.collapse(id.value);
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
      if (!accepted || this.descriptions() !== descriptions || descriptions.disabled || description.invalid) return;

      this.collapse(id.value);
      archived.setValue(true);
      archived.markAsDirty();
    });
  }

  private openAndFocus(id: string, field: 'name' | 'definition'): void {
    this.expand(id);
    afterNextRender(() => this.document.getElementById(this.controlId(id) + '-' + field)?.focus(), { injector: this.injector });
  }
}
