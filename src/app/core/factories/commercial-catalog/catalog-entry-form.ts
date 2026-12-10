import { FormControl, FormGroup, Validators } from '@angular/forms';

import type { CatalogCategory, CatalogProduct } from '../../types/commercial-catalog';
import type {
  CommercialCooperationLength, CommercialEditorDuration, CommercialEditorParticipants,
  CommercialFrequency, CommercialSessionCount,
} from '../../types/commercial-product';
import { setControlEnabled } from '../../utils/form-controls';
import { createUuidFormControl } from '../form-control.factory';
import { createCatalogDescriptionsForm, mapCatalogDescriptionsForm } from './catalog-description-form';
import {
  catalogControl, catalogNumberControl, catalogRangeIsValid, catalogTextControl, requireCatalogValue,
} from './catalog-form-fields';
import { createCatalogPricesForm, mapCatalogPriceForm } from './catalog-price-form';

export function createCatalogCategoryForm(category: CatalogCategory | null) {
  return new FormGroup({
    id: createUuidFormControl(category?.id),
    ...commonFields(category?.data),
    taxDisplayMode: catalogControl<CatalogCategory['data']['taxDisplayMode']>(category?.data.taxDisplayMode ?? 'gross'),
  });
}

export type CatalogCategoryForm = ReturnType<typeof createCatalogCategoryForm>;

export function mapCatalogCategoryForm(form: CatalogCategoryForm, category: CatalogCategory | null): CatalogCategory {
  const { id, taxDisplayMode, name } = form.getRawValue();
  return {
    id,
    data: {
      name: form.controls.name.pristine && category ? category.data.name : name.trim(),
      position: category?.data.position ?? 0,
      archived: category?.data.archived ?? false,
      taxDisplayMode,
    },
  };
}

export function createCatalogProductForm(product: CatalogProduct | null, initialCategoryId: string | null = null) {
  const data = product?.data;
  const form = new FormGroup({
    id: createUuidFormControl(product?.id),
    categoryId: new FormControl(product?.categoryId ?? initialCategoryId, { validators: [Validators.required] }),
    ...commonFields(data),
    descriptions: createCatalogDescriptionsForm(data ? data.descriptions : []),
    prices: createCatalogPricesForm(data?.prices ?? []),
    durationMode: catalogControl<CommercialEditorDuration['mode']>(data?.duration.mode ?? 'not_applicable'),
    durationMinutes: catalogNumberControl(data?.duration.minutes ?? null),
    participantsMode: catalogControl<CommercialEditorParticipants['mode']>(data?.participants.mode ?? 'not_applicable'),
    participantsMin: catalogNumberControl(data?.participants.min ?? null),
    participantsMax: catalogNumberControl(data?.participants.max ?? null),
    participantsPerFacilitatorMax: catalogNumberControl(data?.participants.perFacilitatorMax ?? null),
    sessionsMode: catalogControl<CommercialSessionCount['mode']>(data?.sessions.mode ?? 'not_applicable'),
    sessionsCount: catalogNumberControl(data?.sessions.count ?? null),
    frequencyMode: catalogControl<CommercialFrequency['mode']>(data?.frequency.mode ?? 'not_applicable'),
    frequencyCount: catalogNumberControl(data?.frequency.count ?? null),
    cooperationLengthMode: catalogControl<CommercialCooperationLength['mode']>(data?.cooperationLength.mode ?? 'not_applicable'),
    cooperationLengthSemesters: catalogNumberControl(data?.cooperationLength.semesters ?? null),
    meetingCountMin: catalogNumberControl(data?.meetingCountMin ?? null),
    meetingCountMax: catalogNumberControl(data?.meetingCountMax ?? null),
    facilitatorCount: catalogNumberControl(data?.facilitatorCount ?? null),
    tableCount: catalogNumberControl(data?.tableCount ?? null),
    settlementPartyIds: catalogControl([...(data?.settlementPartyIds ?? [])]),
  });

  form.addValidators(() => {
    const value = form.getRawValue();
    const validStructure =
      (value.durationMode !== 'custom' || value.durationMinutes !== null) &&
      (value.participantsMode !== 'custom' || catalogRangeIsValid(value.participantsMin, value.participantsMax)) &&
      (value.sessionsMode === 'not_applicable' || value.sessionsCount !== null) &&
      (!hasCount(value.frequencyMode) || value.frequencyCount !== null) &&
      (!hasCount(value.cooperationLengthMode) || value.cooperationLengthSemesters !== null) &&
      catalogRangeIsValid(value.meetingCountMin, value.meetingCountMax);
    return validStructure ? null : { catalogStructure: true };
  });
  syncCatalogProductParameterControls(form);
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export type CatalogProductForm = ReturnType<typeof createCatalogProductForm>;

export function syncCatalogProductParameterControls(form: CatalogProductForm): void {
  const fields = form.controls;
  const customParticipants = fields.participantsMode.value === 'custom';

  syncParameterControl(fields.durationMinutes, fields.durationMode.value === 'custom');
  syncParameterControl(fields.participantsMin, customParticipants);
  syncParameterControl(fields.participantsMax, customParticipants);
  syncParameterControl(fields.participantsPerFacilitatorMax, customParticipants);
  syncParameterControl(fields.sessionsCount, fields.sessionsMode.value !== 'not_applicable');
  syncParameterControl(fields.frequencyCount, hasCount(fields.frequencyMode.value));
  syncParameterControl(fields.cooperationLengthSemesters, hasCount(fields.cooperationLengthMode.value));
}

function syncParameterControl(control: FormControl<number | null>, enabled: boolean): void {
  if (!enabled) control.reset(null, { emitEvent: false });
  setControlEnabled(control, enabled);
}

export function mapCatalogProductForm(form: CatalogProductForm, product: CatalogProduct | null): CatalogProduct {
  const value = form.getRawValue();
  const { controls } = form;
  const previous = product?.data;
  const previousPrices = new Map(previous?.prices.map((entry) => [entry.id, entry]));
  return {
    id: value.id,
    categoryId: requireCatalogValue(value.categoryId),
    kind: 'product',
    data: {
      name: controls.name.pristine && previous ? previous.name : value.name.trim(),
      position: previous?.position ?? 0,
      archived: previous?.archived ?? false,
      descriptions: mapCatalogDescriptionsForm(controls.descriptions, previous ? previous.descriptions : []),
      prices: controls.prices.controls.map((entry) => mapCatalogPriceForm(entry, previousPrices.get(entry.controls.id.value))),
      duration: mapDuration(value),
      participants: mapParticipants(value),
      sessions: value.sessionsMode === 'not_applicable'
        ? { mode: 'not_applicable', count: null }
        : { mode: value.sessionsMode, count: requireCatalogValue(value.sessionsCount) },
      frequency: hasCount(value.frequencyMode)
        ? { mode: value.frequencyMode, count: requireCatalogValue(value.frequencyCount) }
        : { mode: value.frequencyMode, count: null },
      cooperationLength: hasCount(value.cooperationLengthMode)
        ? { mode: value.cooperationLengthMode, semesters: requireCatalogValue(value.cooperationLengthSemesters) }
        : { mode: value.cooperationLengthMode, semesters: null },
      meetingCountMin: value.meetingCountMin,
      meetingCountMax: value.meetingCountMax,
      facilitatorCount: value.facilitatorCount,
      tableCount: value.tableCount,
      settlementPartyIds: value.settlementPartyIds,
      addonPolicy: null,
      classification: 'product',
    },
  };
}

function commonFields(data?: { name: string }) {
  return {
    name: catalogTextControl(data?.name ?? null, true),
  };
}

function hasCount<T extends string>(mode: T): mode is Exclude<T, 'one_time' | 'not_applicable'> {
  return mode !== 'one_time' && mode !== 'not_applicable';
}

type ProductValues = ReturnType<CatalogProductForm['getRawValue']>;

function mapDuration(value: ProductValues): CommercialEditorDuration {
  switch (value.durationMode) {
    case 'custom': return { mode: 'custom', minutes: requireCatalogValue(value.durationMinutes) };
    case 'standard': return { mode: 'standard', minutes: null };
    case 'not_applicable': return { mode: 'not_applicable', minutes: null };
  }
}

function mapParticipants(value: ProductValues): CommercialEditorParticipants {
  const { participantsMode, participantsMin, participantsMax, participantsPerFacilitatorMax } = value;
  const empty = { min: null, max: null, perFacilitatorMax: null };
  switch (participantsMode) {
    case 'custom': return { mode: 'custom', min: participantsMin, max: participantsMax, perFacilitatorMax: participantsPerFacilitatorMax };
    case 'standard': return { mode: 'standard', ...empty };
    case 'not_applicable': return { mode: 'not_applicable', ...empty };
  }
}
