import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';

import { hasDuplicateActiveCatalogNames, isCatalogName } from '../../domain/commercial-catalog/catalog-names';
import { getCatalogServicePresets } from '../../domain/commercial-catalog/catalog-service-presets';
import type { CatalogServicePreset, CatalogServicePresetKind } from '../../types/catalog-service-parameters';
import { CATALOG_MAX_DICTIONARY_NAME } from '../../types/commercial-catalog';
import { setControlEnabled } from '../../utils/form-controls';
import { createUuidFormControl } from '../form-control.factory';
import { catalogControl, requireCatalogValue } from './catalog-form-fields';
import {
  type CatalogMeetingsForm, type CatalogRangeForm, createCatalogMeetingsForm, createCatalogRangeForm,
  createRequiredCatalogNumber, mapCatalogMeetingsForm, syncCatalogMeetingsForm,
} from './catalog-service-form';

export function createCatalogServicePresetForm(
  kind: CatalogServicePresetKind, position: number, entry?: CatalogServicePreset,
) {
  const form = new FormGroup({
    id: createUuidFormControl(entry?.id),
    position: catalogControl(position),
    archived: catalogControl(entry?.data.archived ?? false),
    isDefault: catalogControl(entry?.data.isDefault ?? false),
    name: new FormControl(entry?.data.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, ({ value }) => typeof value === 'string' &&
        isCatalogName(value.trim(), CATALOG_MAX_DICTIONARY_NAME) ? null : { catalogPresetName: true }],
    }),
    value: createPresetValueForm(kind, entry),
  });
  syncCatalogServicePresetForm(form);
  return form;
}

export type CatalogServicePresetForm = ReturnType<typeof createCatalogServicePresetForm>;

function createPresetValueForm(kind: CatalogServicePresetKind, entry?: CatalogServicePreset) {
  if (entry && entry.kind !== kind) throw new TypeError(`Cannot edit a ${entry.kind} preset as ${kind}.`);

  switch (kind) {
    case 'duration': return createRequiredCatalogNumber(entry?.kind === kind ? entry.data.value : null);
    case 'participants': return createCatalogRangeForm(entry?.kind === kind ? entry.data.value : null);
    case 'meetings': return createCatalogMeetingsForm(entry?.kind === kind ? entry.data.value : null);
  }
}

export function catalogServicePresetValueFields(form: CatalogServicePresetForm) {
  const value = form.controls.value;
  if (value instanceof FormControl) return { kind: 'duration', form: value } as const;
  if (isCatalogMeetingsForm(value)) return { kind: 'meetings', form: value } as const;
  return { kind: 'participants', form: value } as const;
}

function isCatalogMeetingsForm(form: CatalogRangeForm | CatalogMeetingsForm): form is CatalogMeetingsForm {
  return 'meetingCount' in form.controls;
}

export function syncCatalogServicePresetForm(form: CatalogServicePresetForm): void {
  const { archived, isDefault, name, value } = form.controls;
  if (archived.value && isDefault.value) isDefault.setValue(false, { emitEvent: false });
  setControlEnabled(isDefault, !archived.value);
  setControlEnabled(name, !archived.value);
  setControlEnabled(value, !archived.value);
  const fields = catalogServicePresetValueFields(form);
  if (fields.kind === 'meetings') syncCatalogMeetingsForm(fields.form);
}

export function createCatalogServicePresetsForm(kind: CatalogServicePresetKind, entries: readonly CatalogServicePreset[]) {
  const form = new FormArray(getCatalogServicePresets(entries, kind)
    .map((entry) => createCatalogServicePresetForm(kind, entry.data.position, entry)));
  form.addValidators(() => {
    const rows = form.getRawValue();
    if (hasDuplicateActiveCatalogNames(rows)) return { duplicateCatalogPresetNames: true };
    const defaults = rows.filter(({ isDefault }) => isDefault);
    return defaults.length > 1 || defaults.some(({ archived }) => archived) ? { invalidCatalogDefault: true } : null;
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export type CatalogServicePresetsForm = ReturnType<typeof createCatalogServicePresetsForm>;

export function selectCatalogDefault(form: CatalogServicePresetsForm, selected: CatalogServicePresetForm): void {
  if (!selected.controls.isDefault.value) return;
  for (const row of form.controls) {
    const control = row.controls.isDefault;
    if (row !== selected && control.value) {
      control.setValue(false);
      control.markAsDirty();
    }
  }
}

export function mapCatalogServicePresetsForm(form: CatalogServicePresetsForm): CatalogServicePreset[] {
  return form.controls.map((row) => {
    const { id, name, position, archived, isDefault } = row.getRawValue();
    const data = { name: name.trim(), position, archived, isDefault };
    const fields = catalogServicePresetValueFields(row);
    switch (fields.kind) {
      case 'duration': return { id, kind: fields.kind, data: { ...data, value: requireCatalogValue(fields.form.value) } };
      case 'participants': return { id, kind: fields.kind, data: { ...data, value: fields.form.getRawValue() } };
      case 'meetings': return { id, kind: fields.kind, data: { ...data, value: mapCatalogMeetingsForm(fields.form) } };
    }
  });
}
