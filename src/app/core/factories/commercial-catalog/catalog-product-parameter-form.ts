import { type AbstractControl, FormGroup } from '@angular/forms';

import { requireCatalogServicePreset } from '../../domain/commercial-catalog/catalog-service-presets';
import {
  CATALOG_SERVICE_PRESET_KINDS, type CatalogParameterSelection, type CatalogServicePreset,
  type CatalogServicePresetKind, type CatalogServiceValues,
} from '../../types/catalog-service-parameters';
import type { CatalogProduct } from '../../types/commercial-catalog';
import { setControlEnabled } from '../../utils/form-controls';
import { catalogControl, requireCatalogValue } from './catalog-form-fields';
import {
  createCatalogMeetingsForm, createCatalogRangeForm, createRequiredCatalogNumber,
  mapCatalogMeetingsForm, resetCatalogMeetingsForm, syncCatalogMeetingsForm,
} from './catalog-service-form';

function createSelectionControls<T extends AbstractControl>(
  selection: CatalogParameterSelection<unknown> | undefined, value: T,
) {
  return new FormGroup({
    choice: catalogControl(selection?.presetId ?? selection?.mode ?? 'not_applicable'),
    value,
  });
}

export function createCatalogProductParametersForm(
  data: CatalogProduct['data'] | undefined, presets: readonly CatalogServicePreset[],
) {
  const form = new FormGroup({
    duration: createSelectionControls(data?.duration,
      createRequiredCatalogNumber(initialValue(presets, 'duration', data?.duration))),
    participants: createSelectionControls(data?.participants,
      createCatalogRangeForm(initialValue(presets, 'participants', data?.participants))),
    meetings: createSelectionControls(data?.meetings,
      createCatalogMeetingsForm(initialValue(presets, 'meetings', data?.meetings))),
    facilitators: createCatalogRangeForm(data?.facilitators ?? null, true),
  });
  syncCatalogProductParametersForm(form);
  return form;
}

export type CatalogProductParametersForm = ReturnType<typeof createCatalogProductParametersForm>;

export function syncCatalogProductParametersForm(form: CatalogProductParametersForm): void {
  for (const kind of CATALOG_SERVICE_PRESET_KINDS) syncCatalogProductSelection(form, kind);
}

function syncCatalogProductSelection(form: CatalogProductParametersForm, kind: CatalogServicePresetKind): void {
  const { choice, value } = form.controls[kind].controls;
  setControlEnabled(value, choice.value === 'custom');
  if (kind === 'meetings') syncCatalogMeetingsForm(form.controls.meetings.controls.value);
}

export function updateCatalogProductSelection(
  form: CatalogProductParametersForm, kind: CatalogServicePresetKind, presets: readonly CatalogServicePreset[],
): void {
  const choice = form.controls[kind].controls.choice.value;
  const id = choice === 'custom' || choice === 'not_applicable' ? null : choice;
  switch (kind) {
    case 'duration':
      form.controls.duration.controls.value.reset(findPresetValue(presets, kind, id), { emitEvent: false });
      break;
    case 'participants': {
      const range = findPresetValue(presets, kind, id);
      form.controls.participants.controls.value.reset({ min: range?.min ?? null, max: range?.max ?? null }, { emitEvent: false });
      break;
    }
    case 'meetings':
      resetCatalogMeetingsForm(form.controls.meetings.controls.value, findPresetValue(presets, kind, id));
      break;
  }
  syncCatalogProductSelection(form, kind);
}

export function mapCatalogProductParametersForm(form: CatalogProductParametersForm) {
  const { duration, participants, meetings, facilitators } = form.controls;
  const range = facilitators.getRawValue();
  return {
    duration: mapSelection(duration.controls.choice.value, () => requireCatalogValue(duration.controls.value.value)),
    participants: mapSelection(participants.controls.choice.value, () => participants.controls.value.getRawValue()),
    meetings: mapSelection(meetings.controls.choice.value, () => mapCatalogMeetingsForm(meetings.controls.value)),
    facilitators: range.min === null && range.max === null ? null : range,
  };
}

function mapSelection<T>(choice: string, readCustomValue: () => T): CatalogParameterSelection<T> {
  switch (choice) {
    case 'custom': return { mode: 'custom', presetId: null, value: readCustomValue() };
    case 'not_applicable': return { mode: 'not_applicable', presetId: null, value: null };
    default: return { mode: 'preset', presetId: choice, value: null };
  }
}

function initialValue<K extends CatalogServicePresetKind>(
  presets: readonly CatalogServicePreset[], kind: K, selection?: CatalogParameterSelection<CatalogServiceValues[K]>,
): CatalogServiceValues[K] | null {
  return selection?.mode === 'custom' ? selection.value : findPresetValue(presets, kind, selection?.presetId ?? null);
}

function findPresetValue<K extends CatalogServicePresetKind>(
  presets: readonly CatalogServicePreset[], kind: K, id: string | null,
): CatalogServiceValues[K] | null {
  return id === null ? null : requireCatalogServicePreset(presets, kind, id).data.value;
}
