import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender, ChangeDetectorRef, Component, computed, DestroyRef, inject, Injector, input, linkedSignal,
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InplaceModule } from 'primeng/inplace';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { switchMap } from 'rxjs';

import { STATUS_BADGE_CLASS } from '../../../core/configs/badge-class.config';
import { findDuplicateActiveCatalogNameIndex } from '../../../core/domain/commercial-catalog/catalog-names';
import { hasActiveServicePresetReference } from '../../../core/domain/commercial-catalog/catalog-service-presets';
import {
  type CatalogServicePresetForm, type CatalogServicePresetsForm, catalogServicePresetValueFields,
  createCatalogServicePresetForm, selectCatalogDefault, syncCatalogServicePresetForm,
} from '../../../core/factories/commercial-catalog/catalog-service-preset-form';
import { type CatalogMeetingsForm, mapCatalogMeetingsForm } from '../../../core/factories/commercial-catalog/catalog-service-form';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import { createCommonDurationUnitI18n } from '../../../core/translations/common.i18n';
import type { CatalogServicePresetKind } from '../../../core/types/catalog-service-parameters';
import { CATALOG_MAX_INTEGER, type CatalogDocument } from '../../../core/types/commercial-catalog';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { CatalogInlineEdit } from './catalog-inline-edit';
import { CatalogMeetingFields } from './catalog-meeting-fields';
import { CatalogRangeFields } from './catalog-range-fields';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-service-presets',
  imports: [
    NgTemplateOutlet, ReactiveFormsModule, ButtonModule, CheckboxModule, InplaceModule, InputNumberModule, InputTextModule,
    TableModule, ResponsiveTableCell,
    CatalogInlineEdit, CatalogMeetingFields, CatalogRangeFields,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-service-presets.html',
})
export class CatalogServicePresets {
  readonly kind = input.required<CatalogServicePresetKind>();
  readonly presets = input.required<CatalogServicePresetsForm>();
  readonly draft = input.required<Readonly<CatalogDocument>>();

  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly presetEvents = toSignal(toObservable(this.presets).pipe(switchMap((presets) => presets.events)));
  private readonly expandedPreset = linkedSignal<CatalogServicePresetsForm, string | null>({
    source: this.presets,
    computation: () => null,
  });

  protected readonly durationUnit = createCommonDurationUnitI18n();
  protected readonly inlineFields = linkedSignal<CatalogServicePresetsForm, ReadonlySet<string>>({
    source: this.presets,
    computation: () => new Set(),
  });
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly badgeClass = STATUS_BADGE_CLASS;
  protected readonly selectDefault = selectCatalogDefault;
  protected readonly maxInteger = CATALOG_MAX_INTEGER;
  protected readonly persisted = computed(() => new Map(this.draft().servicePresets.map((entry) => [entry.id, entry])));
  protected readonly rows = computed(() => {
    this.presetEvents();
    return this.presets().controls.map((entry) => {
      const value = catalogServicePresetValueFields(entry);
      return {
        id: entry.controls.id.value,
        entry,
        value,
        meetingLabels: value.kind === 'meetings' ? this.meetingLabels(value.form) : [],
      };
    });
  });
  protected readonly trackRow = (_index: number, row: { id: string }) => row.id;
  protected readonly expandedRowKeys = computed<Record<string, boolean>>(() => {
    const id = this.expandedPreset();
    return id === null ? {} : { [id]: true };
  });

  revealInvalidPreset(): void {
    const row = this.rows().find(({ entry }) => entry.invalid) ?? this.duplicateNameRow();
    if (!row) return;

    const id = this.controlId(row.id);
    const nameInvalid = row.entry.controls.name.invalid || row.entry.valid;
    switch (row.value.kind) {
      case 'meetings':
        this.expand(row.id);
        this.focus(nameInvalid ? id + '-name' : id + '-' + this.invalidMeetingField(row.value.form));
        break;
      case 'duration':
        this.openInline(nameInvalid ? id + '-name' : id + '-parameters', id + (nameInvalid ? '-name' : '-duration'));
        break;
      case 'participants': {
        const bound = row.value.form.controls.max.invalid && !row.value.form.controls.min.invalid ? '-max' : '-min';
        this.openInline(nameInvalid ? id + '-name' : id + '-parameters', id + (nameInvalid ? '-name' : bound));
        break;
      }
    }
  }

  protected controlId(id: string): string {
    return 'catalog-service-preset-' + id;
  }

  protected openInline(cell: string, field: string): void {
    this.inlineFields.update((current) => new Set([...current, cell]));
    this.focus(field);
  }

  protected closeInline(cell: string): void {
    this.inlineFields.update((current) => {
      const next = new Set(current);
      next.delete(cell);
      return next;
    });
    this.focus(cell + '-display');
  }

  protected expand(id: string): void {
    this.expandedPreset.set(id);
  }

  protected collapse(id: string): void {
    if (this.expandedPreset() === id) this.expandedPreset.set(null);
  }

  private meetingLabels(form: CatalogMeetingsForm): string[] {
    if (form.invalid) return [];

    const { meetingCount, frequency, cooperationLength } = mapCatalogMeetingsForm(form);
    const copy = this.i18n.copy();
    const labels: string[] = [];
    if (meetingCount !== null) labels.push(`${copy.meetingCount}: ${meetingCount}`);
    if (frequency) labels.push(`${copy.frequency}: ${this.i18n.frequencyLabel(frequency)}`);
    if (cooperationLength) labels.push(`${this.i18n.labels().cooperationLength}: ${this.i18n.cooperationLabel(cooperationLength)}`);
    return labels;
  }

  protected add(): void {
    const presets = this.presets();
    if (presets.disabled) return;
    const last = presets.getRawValue().reduce((position, entry) => Math.max(position, entry.position), -1);
    const entry = createCatalogServicePresetForm(this.kind(), Math.min(last + 1, CATALOG_MAX_INTEGER));
    presets.push(entry);
    presets.markAsDirty();
    const rowId = entry.controls.id.value;
    const id = this.controlId(rowId);
    if (this.kind() === 'meetings') {
      this.expand(rowId);
    } else {
      this.inlineFields.update((current) => new Set([...current, id + '-name', id + '-parameters']));
    }
    this.focus(id + '-name');
  }

  protected withdraw(entry: CatalogServicePresetForm): void {
    const presets = this.presets();
    const index = presets.controls.indexOf(entry);
    const { id, name, archived } = entry.getRawValue();
    if (index < 0 || presets.disabled || archived) return;

    const saved = this.persisted().get(id);
    if (!saved) {
      this.closeEditors(id);
      presets.removeAt(index);
      presets.markAsDirty();
      return;
    }

    const copy = this.i18n.copy().serviceParameters;
    const hasReplacement = presets.getRawValue().some((row) => row.id !== id && !row.archived && row.isDefault);
    if (hasActiveServicePresetReference(this.draft(), saved.kind, new Set([id]), hasReplacement)) {
      this.toast.danger({ summary: copy.inUse });
      return;
    }

    const actions = this.i18n.actions();
    this.confirm.modalDecision({
      header: actions.archive,
      message: copy.archiveConfirm.replace('{{name}}', () => name.trim()),
      acceptLabel: actions.archive,
      rejectLabel: actions.cancel,
      acceptSeverity: 'danger',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((accepted) => {
      if (!accepted || this.presets() !== presets || presets.disabled || entry.invalid) return;
      entry.controls.archived.setValue(true);
      entry.controls.archived.markAsDirty();
      syncCatalogServicePresetForm(entry);
      this.closeEditors(id);
      this.changeDetector.markForCheck();
    });
  }

  private closeEditors(id: string): void {
    if (this.kind() === 'meetings') {
      this.collapse(id);
    } else {
      const key = this.controlId(id);
      this.inlineFields.update((current) => {
        const next = new Set(current);
        next.delete(key + '-name');
        next.delete(key + '-parameters');
        return next;
      });
    }
  }

  private duplicateNameRow() {
    const presets = this.presets();
    if (!presets.hasError('duplicateCatalogPresetNames')) return undefined;
    const index = findDuplicateActiveCatalogNameIndex(presets.getRawValue());
    return index === -1 ? undefined : this.rows()[index];
  }

  private invalidMeetingField(form: CatalogMeetingsForm): string {
    const { meetingCount, frequency, cooperationLength } = form.controls;
    const cadence = frequency.controls.value.controls;
    const cooperation = cooperationLength.controls.value.controls;
    const fields = [
      ['count', meetingCount],
      ['frequency-count', cadence.count],
      ['frequency-interval', cadence.interval],
      ['frequency-unit', cadence.unit],
      ['cooperation-mode', cooperation.mode],
      ['cooperation-count', cooperation.count],
      ['cooperation-unit', cooperation.unit],
    ] as const;
    return fields.find(([, control]) => control.invalid)?.[0] ?? 'count';
  }

  private focus(id: string): void {
    afterNextRender(() => this.document.getElementById(id)?.focus(), { injector: this.injector });
  }
}
