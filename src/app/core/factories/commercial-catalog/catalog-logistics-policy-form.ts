import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';

import { nextCatalogItemPosition } from '../../domain/commercial-catalog/catalog-draft';
import {
  changedTariffPurpose, hasPolicyNamePlaceholder, invalidMealBandIndex, isMealDeduction, sameMealBand,
  validMealDeductionTotal,
} from '../../domain/commercial-catalog/catalog-logistics';
import { findDuplicateActiveCatalogNameIndex } from '../../domain/commercial-catalog/catalog-names';
import {
  CATALOG_LOGISTICS_PURPOSES, CATALOG_MAX_INTEGER, CATALOG_MEALS, type CatalogAddon, type CatalogChange,
  type CatalogDocument, type CatalogLogisticsPolicy, type CatalogLogisticsPurpose, type CatalogMealBand,
  type CatalogMealDeductions, type CatalogVersion,
} from '../../types/commercial-catalog';
import { createUuidFormControl } from '../form-control.factory';
import {
  type CatalogMealTariffForm, createCatalogMealTariffForm, mapCatalogMealTariffForm, syncCatalogMealTariffForm,
} from './catalog-entry-form';
import { catalogControl, catalogDictionaryNameControl, catalogNumberControl, requireCatalogValue } from './catalog-form-fields';
import { createRequiredCatalogNumber } from './catalog-service-form';

type TariffSelection = Pick<CatalogMealBand, 'itemId' | 'priceVariantId'>;

export function createCatalogMealBandForm(band?: CatalogMealBand) {
  return new FormGroup<{
    maxMinutes: FormControl<number | null>;
    selection: FormControl<TariffSelection | null>;
    newTariff?: CatalogMealTariffForm;
  }>({
    maxMinutes: catalogNumberControl(band?.maxMinutes ?? null),
    selection: new FormControl<TariffSelection | null>(
      band ? { itemId: band.itemId, priceVariantId: band.priceVariantId } : null, Validators.required,
    ),
  });
}

export type CatalogMealBandForm = ReturnType<typeof createCatalogMealBandForm>;

export function toggleNewMealTariff(band: CatalogMealBandForm): void {
  if (band.disabled) return;
  const { selection, newTariff } = band.controls;
  if (newTariff) {
    selection.enable();
    band.removeControl('newTariff');
  } else {
    band.addControl('newTariff', createCatalogMealTariffForm());
    selection.disable();
  }
  band.markAsDirty();
}

export function mealBandMinimum(bands: FormArray<CatalogMealBandForm>, index: number): number | null {
  if (index === 0) return 1;
  const maximum = bands.at(index - 1).controls.maxMinutes.value;
  return maximum === null ? null : maximum + 1;
}

function createBands(bands?: CatalogMealBand[]) {
  const form = new FormArray(bands ? bands.map(createCatalogMealBandForm) : [createCatalogMealBandForm()]);
  form.addValidators(() => {
    const index = invalidMealBandIndex(form.controls.map((band, i) => ({
      minMinutes: mealBandMinimum(form, i) ?? 0, maxMinutes: band.controls.maxMinutes.value,
    })));
    return index === -1 ? null : { invalidBand: index };
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

function createDeductions(deductions?: CatalogMealDeductions) {
  const rate = (value = 0) => new FormControl<number | null>(value, {
    validators: [({ value }) => isMealDeduction(value) ? null : { deduction: true }],
  });
  const form = new FormGroup({
    breakfast: rate(deductions?.breakfast), lunch: rate(deductions?.lunch), dinner: rate(deductions?.dinner),
  });
  form.addValidators(() => {
    const { breakfast, lunch, dinner } = form.getRawValue();
    if (breakfast === null || lunch === null || dinner === null) return null;
    return validMealDeductionTotal({ breakfast, lunch, dinner }) ? null : { deductionTotal: true };
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export function createCatalogLogisticsPolicyForm(position: number, entry?: CatalogLogisticsPolicy) {
  const data = entry?.data;
  const name = catalogDictionaryNameControl(data?.name);
  name.addValidators(() => hasPolicyNamePlaceholder(name.value) ? { policyNamePlaceholder: true } : null);
  name.updateValueAndValidity({ emitEvent: false });
  const form = new FormGroup({
    id: createUuidFormControl(entry?.id),
    position: catalogControl(position),
    archived: catalogControl(data?.archived ?? false),
    name,
    purpose: new FormControl<CatalogLogisticsPurpose | null>(data?.purpose ?? null, Validators.required),
    mealBands: createBands(data?.mealBands),
    mealDeductions: createDeductions(data?.mealDeductions),
  });
  syncCatalogLogisticsPolicyForm(form, !!entry);
  return form;
}

export type CatalogLogisticsPolicyForm = ReturnType<typeof createCatalogLogisticsPolicyForm>;

export function syncCatalogLogisticsPolicyForm(form: CatalogLogisticsPolicyForm, saved: boolean): void {
  const { archived, name, purpose, mealBands, mealDeductions } = form.controls;
  if (saved) purpose.disable({ emitEvent: false });
  if (archived.value) {
    for (const control of [name, mealBands, mealDeductions]) control.disable({ emitEvent: false });
    return;
  }
  for (const { controls: { selection, newTariff } } of mealBands.controls) {
    if (!newTariff) continue;
    selection.disable({ emitEvent: false });
    syncCatalogMealTariffForm(newTariff);
  }
}

export function createCatalogLogisticsPoliciesForm(draft: CatalogDocument) {
  const form = new FormArray(draft.logisticsPolicies.map((entry) => createCatalogLogisticsPolicyForm(entry.data.position, entry)));
  form.addValidators(() => {
    for (const purpose of CATALOG_LOGISTICS_PURPOSES) {
      const group = form.controls.filter((row) => row.controls.purpose.value === purpose);
      const duplicate = findDuplicateActiveCatalogNameIndex(group.map(({ controls }) =>
        ({ name: controls.name.value, archived: controls.archived.value })));
      if (duplicate !== -1) return { duplicatePolicyName: group[duplicate].controls.id.value };
    }
    if (form.controls.some((row) => !row.valid)) return null;
    const tariff = changedTariffPurpose(draft, form.controls.map(mapPolicy));
    if (!tariff) return null;
    const usesTariff = ({ itemId }: CatalogMealBand) => itemId === tariff.id;
    const previous = draft.logisticsPolicies.find(({ data }) => data.mealBands.some(usesTariff));
    return {
      tariffPurpose: previous?.id,
      tariffName: tariff.data.name,
      tariffBandIndex: previous?.data.mealBands.findIndex(usesTariff),
    };
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export type CatalogLogisticsPoliciesForm = ReturnType<typeof createCatalogLogisticsPoliciesForm>;

function mapPolicy(row: CatalogLogisticsPolicyForm): CatalogLogisticsPolicy {
  const { id, position, archived, name, purpose, mealBands, mealDeductions } = row.controls;
  const { breakfast, lunch, dinner } = mealDeductions.getRawValue();
  return {
    id: id.value,
    data: {
      name: name.value.trim(), position: position.value, archived: archived.value,
      purpose: requireCatalogValue(purpose.value),
      mealDeductions: {
        breakfast: requireCatalogValue(breakfast), lunch: requireCatalogValue(lunch), dinner: requireCatalogValue(dinner),
      },
      mealBands: mealBands.controls.map(({ controls: { maxMinutes, selection, newTariff } }, index) => ({
        minMinutes: requireCatalogValue(mealBandMinimum(mealBands, index)),
        maxMinutes: maxMinutes.value,
        ...(newTariff ? {
          itemId: newTariff.controls.id.value, priceVariantId: newTariff.controls.prices.at(0).controls.id.value,
        } : requireCatalogValue(selection.value)),
      })),
    },
  };
}

export function mapCatalogLogisticsPoliciesForm(
  form: CatalogLogisticsPoliciesForm, draft: CatalogDocument,
): Extract<CatalogChange, { kind: 'logisticsPolicies' }> {
  const position = nextCatalogItemPosition(draft);
  const tariffs: CatalogAddon[] = [];
  for (const row of form.controls) {
    for (const { controls: { newTariff } } of row.controls.mealBands.controls) {
      if (newTariff) tariffs.push(mapCatalogMealTariffForm(newTariff, Math.min(position + tariffs.length, CATALOG_MAX_INTEGER)));
    }
  }
  return { kind: 'logisticsPolicies', entries: form.controls.map(mapPolicy), tariffs };
}

export function hasCatalogLogisticsPolicyChanges(form: CatalogLogisticsPoliciesForm, draft: CatalogDocument): boolean {
  if (form.length !== draft.logisticsPolicies.length) return true;
  return form.controls.some((row, index) => {
    const { id, data } = mapPolicy(row);
    const previous = draft.logisticsPolicies[index];
    const original = previous.data;
    return previous.id !== id || data.archived !== original.archived || data.name !== original.name ||
      data.purpose !== original.purpose || data.mealBands.length !== original.mealBands.length ||
      data.mealBands.some((band, i) => !sameMealBand(band, original.mealBands[i])) ||
      CATALOG_MEALS.some((key) => data.mealDeductions[key] !== original.mealDeductions[key]);
  });
}

export function createCatalogMealAllowanceForm() {
  return new FormGroup({
    state: new FormControl<CatalogVersion | null>(null, Validators.required),
    purpose: new FormControl<CatalogLogisticsPurpose | null>(null, Validators.required),
    policyId: new FormControl<string | null>(null, Validators.required),
    travelMinutes: createRequiredCatalogNumber(null),
    breakfastProvided: catalogControl(false),
    lunchProvided: catalogControl(false),
    dinnerProvided: catalogControl(false),
  });
}
