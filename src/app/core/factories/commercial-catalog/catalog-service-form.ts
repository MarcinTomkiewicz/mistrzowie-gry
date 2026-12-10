import { type AbstractControl, FormControl, FormGroup, Validators } from '@angular/forms';

import { isCatalogParameterRange } from '../../domain/commercial-catalog/catalog-service-presets';
import type {
  CatalogCooperationLength, CatalogFrequency, CatalogMeetingParameters, CatalogParameterRange,
} from '../../types/catalog-service-parameters';
import { setControlEnabled } from '../../utils/form-controls';
import { catalogControl, catalogNumberControl, requireCatalogValue } from './catalog-form-fields';

export function createCatalogRangeForm(value: CatalogParameterRange | null, optional = false) {
  const form = new FormGroup({
    min: catalogNumberControl(value?.min ?? null),
    max: catalogNumberControl(value?.max ?? null),
  });
  form.addValidators(() => {
    const range = form.getRawValue();
    const empty = range.min === null && range.max === null;
    return (optional && empty) || isCatalogParameterRange(range) ? null : { catalogRange: true };
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export type CatalogRangeForm = ReturnType<typeof createCatalogRangeForm>;

export function createCatalogFrequencyForm(value: CatalogFrequency | null) {
  const initial = frequencyFormValue(value);
  const form = new FormGroup({
    included: catalogControl(initial.included),
    value: new FormGroup({
      count: createRequiredCatalogNumber(initial.value.count),
      interval: createRequiredCatalogNumber(initial.value.interval),
      unit: createRequiredCatalogChoice(initial.value.unit),
    }),
  });
  syncCatalogFrequencyForm(form);
  return form;
}

export type CatalogFrequencyForm = ReturnType<typeof createCatalogFrequencyForm>;

export function syncCatalogFrequencyForm(form: CatalogFrequencyForm): void {
  const { included, value } = form.controls;
  syncOptionalFields(value, included.value);
}

export function mapCatalogFrequencyForm(form: CatalogFrequencyForm): CatalogFrequency | null {
  const { included, value: { count, interval, unit } } = form.getRawValue();
  return included
    ? { count: requireCatalogValue(count), interval: requireCatalogValue(interval), unit: requireCatalogValue(unit) }
    : null;
}

export function createCatalogMeetingsForm(value: CatalogMeetingParameters | null) {
  const cooperation = cooperationFormValue(value?.cooperationLength ?? null);
  const form = new FormGroup({
    meetingCount: catalogNumberControl(value?.meetingCount ?? null),
    frequency: createCatalogFrequencyForm(value?.frequency ?? null),
    cooperationLength: new FormGroup({
      included: catalogControl(cooperation.included),
      value: new FormGroup({
        mode: createRequiredCatalogChoice(cooperation.value.mode),
        count: createRequiredCatalogNumber(cooperation.value.count),
        unit: createRequiredCatalogChoice(cooperation.value.unit),
      }),
    }),
  });
  form.addValidators(() => {
    const { meetingCount, frequency, cooperationLength } = form.getRawValue();
    return meetingCount !== null || frequency.included || cooperationLength.included ? null : { catalogMeetings: true };
  });
  syncCatalogMeetingsForm(form);
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export type CatalogMeetingsForm = ReturnType<typeof createCatalogMeetingsForm>;

export function resetCatalogMeetingsForm(form: CatalogMeetingsForm, value: CatalogMeetingParameters | null): void {
  form.reset({
    meetingCount: value?.meetingCount ?? null,
    frequency: frequencyFormValue(value?.frequency ?? null),
    cooperationLength: cooperationFormValue(value?.cooperationLength ?? null),
  }, { emitEvent: false });
  syncCatalogMeetingsForm(form);
}

export function syncCatalogMeetingsForm(form: CatalogMeetingsForm): void {
  if (form.disabled) return;

  const { frequency, cooperationLength } = form.controls;
  syncCatalogFrequencyForm(frequency);
  syncOptionalFields(cooperationLength.controls.value, cooperationLength.controls.included.value);
}

export function mapCatalogMeetingsForm(form: CatalogMeetingsForm): CatalogMeetingParameters {
  const { meetingCount, cooperationLength } = form.getRawValue();
  const { mode, count, unit } = cooperationLength.value;
  return {
    meetingCount,
    frequency: mapCatalogFrequencyForm(form.controls.frequency),
    cooperationLength: cooperationLength.included
      ? { mode: requireCatalogValue(mode), count: requireCatalogValue(count), unit: requireCatalogValue(unit) }
      : null,
  };
}

export function createRequiredCatalogNumber(value: number | null) {
  const control = catalogNumberControl(value);
  control.addValidators(Validators.required);
  control.updateValueAndValidity({ emitEvent: false });
  return control;
}

function createRequiredCatalogChoice<T extends string>(value: T | null): FormControl<T | null> {
  return new FormControl(value, { validators: [Validators.required] });
}

function syncOptionalFields(value: AbstractControl, included: boolean): void {
  if (!included) value.reset(undefined, { emitEvent: false });
  setControlEnabled(value, included);
}

function frequencyFormValue(frequency: CatalogFrequency | null) {
  return {
    included: frequency !== null,
    value: {
      count: frequency?.count ?? null,
      interval: frequency?.interval ?? null,
      unit: frequency?.unit ?? null,
    },
  };
}

function cooperationFormValue(cooperation: CatalogCooperationLength | null) {
  return {
    included: cooperation !== null,
    value: {
      mode: cooperation?.mode ?? null,
      count: cooperation?.count ?? null,
      unit: cooperation?.unit ?? null,
    },
  };
}
