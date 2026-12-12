import { type AbstractControl, FormGroup } from '@angular/forms';

import { catalogSelectionPreset, defaultCatalogPreset } from '../../domain/commercial-catalog/catalog-service-presets';
import {
  CATALOG_SERVICE_PRESET_KINDS, type CatalogParameterRange, type CatalogParameterSelection, type CatalogServicePreset,
  type CatalogServicePresetKind, type CatalogServiceValues,
} from '../../types/catalog-service-parameters';
import type { CatalogItem } from '../../types/commercial-catalog';
import { setControlEnabled } from '../../utils/form-controls';
import { catalogControl, catalogRangeIsValid, requireCatalogValue } from './catalog-form-fields';
import {
  createCatalogMeetingsForm, createCatalogRangeForm, createRequiredCatalogNumber,
  mapCatalogMeetingsForm, resetCatalogMeetingsForm, syncCatalogMeetingsForm,
} from './catalog-service-form';

function createSelectionControls<T extends AbstractControl>(
  selection: CatalogParameterSelection<unknown> | undefined, value: T, hasDefault: boolean,
) {
  const choice = catalogControl(selection?.presetId ?? selection?.mode ?? 'not_applicable');
  choice.addValidators(() => choice.value === 'inherit' && !hasDefault ? { missingCatalogDefault: true } : null);
  choice.updateValueAndValidity({ emitEvent: false });
  return new FormGroup({ choice, value });
}

export function createCatalogServiceParametersForm(
  data: CatalogItem['data'] | undefined, presets: readonly CatalogServicePreset[],
) {
  const form = new FormGroup({
    duration: createSelectionControls(data?.duration,
      createRequiredCatalogNumber(initialValue(presets, 'duration', data?.duration)), !!defaultCatalogPreset(presets, 'duration')),
    participants: createSelectionControls(data?.participants,
      createCatalogRangeForm(initialValue(presets, 'participants', data?.participants)), !!defaultCatalogPreset(presets, 'participants')),
    meetings: createSelectionControls(data?.meetings,
      createCatalogMeetingsForm(initialValue(presets, 'meetings', data?.meetings)), !!defaultCatalogPreset(presets, 'meetings')),
    facilitators: createCatalogFacilitatorForm(data?.facilitators ?? null),
  });
  syncCatalogServiceParametersForm(form);
  return form;
}

export type CatalogServiceParametersForm = ReturnType<typeof createCatalogServiceParametersForm>;

export function syncCatalogServiceParametersForm(form: CatalogServiceParametersForm): void {
  for (const kind of CATALOG_SERVICE_PRESET_KINDS) syncCatalogServiceSelection(form, kind);
  syncCatalogFacilitatorFields(form.controls.facilitators);
}

function syncCatalogServiceSelection(form: CatalogServiceParametersForm, kind: CatalogServicePresetKind): void {
  const { choice, value } = form.controls[kind].controls;
  setControlEnabled(value, choice.value === 'custom');
  if (kind === 'meetings') syncCatalogMeetingsForm(form.controls.meetings.controls.value);
}

export function updateCatalogServiceSelection(
  form: CatalogServiceParametersForm, kind: CatalogServicePresetKind, presets: readonly CatalogServicePreset[],
): void {
  const choice = form.controls[kind].controls.choice.value;
  switch (kind) {
    case 'duration':
      form.controls.duration.controls.value.reset(catalogSelectionPreset(presets, kind, choice)?.data.value ?? null, { emitEvent: false });
      break;
    case 'participants': {
      const range = catalogSelectionPreset(presets, kind, choice)?.data.value ?? null;
      form.controls.participants.controls.value.reset({ min: range?.min ?? null, max: range?.max ?? null }, { emitEvent: false });
      break;
    }
    case 'meetings':
      resetCatalogMeetingsForm(form.controls.meetings.controls.value, catalogSelectionPreset(presets, kind, choice)?.data.value ?? null);
      break;
  }
  syncCatalogServiceSelection(form, kind);
}

export function mapCatalogServiceParametersForm(form: CatalogServiceParametersForm) {
  const { duration, participants, meetings, facilitators } = form.controls;
  return {
    duration: mapSelection(duration.controls.choice.value, () => requireCatalogValue(duration.controls.value.value)),
    participants: mapSelection(participants.controls.choice.value, () => participants.controls.value.getRawValue()),
    meetings: mapSelection(meetings.controls.choice.value, () => mapCatalogMeetingsForm(meetings.controls.value)),
    facilitators: mapCatalogFacilitatorForm(facilitators),
  };
}

function mapSelection<T>(choice: string, readCustomValue: () => T): CatalogParameterSelection<T> {
  switch (choice) {
    case 'custom': return { mode: 'custom', presetId: null, value: readCustomValue() };
    case 'inherit':
    case 'not_applicable': return { mode: choice, presetId: null, value: null };
    default: return { mode: 'preset', presetId: choice, value: null };
  }
}

function initialValue<K extends CatalogServicePresetKind>(
  presets: readonly CatalogServicePreset[], kind: K, selection?: CatalogParameterSelection<CatalogServiceValues[K]>,
): CatalogServiceValues[K] | null {
  if (!selection || selection.mode === 'custom') return selection?.value ?? null;
  return catalogSelectionPreset(presets, kind, selection.presetId ?? selection.mode)?.data.value ?? null;
}

type CatalogFacilitatorMode = 'exact' | 'minimum' | 'maximum' | 'range' | 'unspecified';

function facilitatorMode(range: CatalogParameterRange | null): CatalogFacilitatorMode {
  if (range === null) return 'unspecified';
  if (range.min === null) return 'maximum';
  if (range.max === null) return 'minimum';
  return range.min === range.max ? 'exact' : 'range';
}

function createCatalogFacilitatorForm(range: CatalogParameterRange | null) {
  const mode = facilitatorMode(range);
  const form = new FormGroup({
    mode: catalogControl(mode),
    count: createRequiredCatalogNumber(range?.min ?? range?.max ?? null),
    upperBound: createRequiredCatalogNumber(mode === 'range' ? range?.max ?? null : null),
  });
  form.addValidators(() => {
    const { mode, count, upperBound } = form.getRawValue();
    return mode !== 'range' || catalogRangeIsValid(count, upperBound) ? null : { catalogFacilitatorRange: true };
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

type CatalogFacilitatorForm = ReturnType<typeof createCatalogFacilitatorForm>;

export function syncCatalogFacilitatorFields(form: CatalogFacilitatorForm): void {
  const { mode, count, upperBound } = form.controls;
  setControlEnabled(count, mode.value !== 'unspecified');
  setControlEnabled(upperBound, mode.value === 'range');
}

function mapCatalogFacilitatorForm(form: CatalogFacilitatorForm): CatalogParameterRange | null {
  const { mode, count, upperBound } = form.getRawValue();
  if (mode === 'unspecified') return null;

  const quantity = requireCatalogValue(count);
  switch (mode) {
    case 'exact': return { min: quantity, max: quantity };
    case 'minimum': return { min: quantity, max: null };
    case 'maximum': return { min: null, max: quantity };
    case 'range': return { min: quantity, max: requireCatalogValue(upperBound) };
  }
}
