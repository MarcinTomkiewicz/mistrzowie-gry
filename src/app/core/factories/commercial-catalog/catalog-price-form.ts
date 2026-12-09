import { FormArray, FormControl, FormGroup } from '@angular/forms';

import {
  CATALOG_MAX_AMOUNT, CATALOG_MAX_TEXT, CATALOG_NUMERIC_PRICE_PARAMETERS, CATALOG_TIER_MODES,
  type CatalogBillingPeriod, type CatalogPriceEntry,
  type CatalogPriceParameters, type CatalogPriceStatus, type CatalogProductChargeMode, type CatalogTierSource,
} from '../../types/commercial-catalog';
import { normalizeText } from '../../utils/normalize-text';
import { pricePrecisionValidator } from '../../validators/price.validator';
import { createUuidFormControl } from '../form-control.factory';
import { createPriceEditorForm, mapPriceEditorForm } from '../price-editor-form.factory';
import {
  catalogControl, catalogNumberControl, catalogRangeIsValid, catalogTextControl, requireCatalogValue,
} from './catalog-form-fields';

export function createCatalogPriceForm(entry?: CatalogPriceEntry) {
  const { baseQuantitySource, ...parameters } = entry?.parameters ?? {};
  const chargeMode = entry?.chargeMode ?? 'selected';
  if (chargeMode === 'base_quantity' || baseQuantitySource !== undefined) {
    throw new TypeError('Base quantity pricing belongs to add-ons.');
  }

  const price = createPriceEditorForm(entry?.price);
  price.addValidators(() => {
    const { type, value, minValue, maxValue, note } = price.getRawValue();
    const { amount, minAmount, maxAmount } = price.controls;
    const validPercent = (number: number | null) => number !== null && number > 0 && number <= 100;
    const validNote = [...note.trim()].length <= CATALOG_MAX_TEXT;
    if (!validNote) return { priceNoteLength: true };

    switch (type) {
      case 'fixed':
      case 'from': return validCatalogMoney(amount) ? null : { price: true };
      case 'range': return validCatalogMoney(minAmount) && validCatalogMoney(maxAmount) ? null : { price: true };
      case 'percentage': return (value === null
        ? validPercent(minValue) && validPercent(maxValue)
        : validPercent(value)) ? null : { percentage: true };
      default: return null;
    }
  });
  price.updateValueAndValidity({ emitEvent: false });

  const form = new FormGroup({
    id: createUuidFormControl(entry?.id),
    label: catalogTextControl(entry?.label ?? null),
    primary: catalogControl(entry?.primary ?? false),
    billingPeriod: new FormControl<CatalogBillingPeriod | null>(entry?.billingPeriod ?? null),
    chargeMode: catalogControl<CatalogProductChargeMode>(chargeMode),
    status: catalogControl<CatalogPriceStatus>(entry?.status ?? 'active'),
    tierSource: catalogControl<CatalogTierSource>(entry?.quantityRange?.source ?? 'tables'),
    tierMin: catalogNumberControl(entry?.quantityRange?.min ?? null),
    tierMax: catalogNumberControl(entry?.quantityRange?.max ?? null),
    durationMinutes: catalogNumberControl(parameters.durationMinutes ?? null),
    weeklyMeetings: catalogNumberControl(parameters.weeklyMeetings ?? null),
    monthlyMeetings: catalogNumberControl(parameters.monthlyMeetings ?? null),
    programMeetings: catalogNumberControl(parameters.programMeetings ?? null),
    minTravelMinutes: catalogNumberControl(parameters.minTravelMinutes ?? null, 0),
    hasMaxTravelMinutes: catalogControl(Object.hasOwn(parameters, 'maxTravelMinutes')),
    maxTravelMinutes: catalogNumberControl(parameters.maxTravelMinutes ?? null),
    price,
  });
  form.addValidators(() => {
    const value = form.getRawValue();
    if (isCatalogTier(value.chargeMode)) {
      const { billingPeriod, tierMin, tierMax, tierSource } = value;
      return billingPeriod && tierMin !== null && catalogRangeIsValid(tierMin, tierMax) &&
        value.price.type === 'fixed' &&
        (value.chargeMode === 'flat' || value.price.unit === tierUnit(tierSource))
        ? null : { catalogTier: true };
    }

    return (value.weeklyMeetings === null || value.monthlyMeetings === null) &&
      (!value.hasMaxTravelMinutes || catalogRangeIsValid(value.minTravelMinutes, value.maxTravelMinutes))
      ? null : { catalogParameters: true };
  });
  syncCatalogPriceFields(form);
  return form;
}

export type CatalogPriceForm = ReturnType<typeof createCatalogPriceForm>;

export function syncCatalogPriceFields(form: CatalogPriceForm): void {
  const fields = form.controls;
  const mode = fields.chargeMode.value;

  if (isCatalogTier(mode)) {
    if (fields.status.value !== 'active') fields.status.reset('active');
    for (const key of CATALOG_NUMERIC_PRICE_PARAMETERS) fields[key].reset();
    fields.hasMaxTravelMinutes.reset(false);

    const { type, unit } = fields.price.controls;
    if (type.value !== 'fixed') {
      type.setValue('fixed');
      type.markAsDirty();
    }
    const requiredUnit = tierUnit(fields.tierSource.value);
    if (mode !== 'flat' && unit.value !== requiredUnit) {
      unit.setValue(requiredUnit);
      unit.markAsDirty();
    }
  } else {
    fields.tierSource.reset('tables');
    fields.tierMin.reset();
    fields.tierMax.reset();
  }

  if (mode === 'reference' || fields.status.value === 'planned') fields.primary.reset(false);
  if (!fields.hasMaxTravelMinutes.value) fields.maxTravelMinutes.reset();
}

function validCatalogMoney(control: FormControl<number | null>): boolean {
  const value = control.value;
  return value !== null && value <= CATALOG_MAX_AMOUNT && pricePrecisionValidator(control) === null;
}

export function isCatalogTier(mode: CatalogProductChargeMode): mode is typeof CATALOG_TIER_MODES[number] {
  return CATALOG_TIER_MODES.some((tier) => tier === mode);
}

export function tierUnit(source: CatalogTierSource): 'table' | 'participant' {
  return source === 'tables' ? 'table' : 'participant';
}

export function mapCatalogPriceForm(form: CatalogPriceForm, previous?: CatalogPriceEntry): CatalogPriceEntry {
  const value = form.getRawValue();
  const tier = isCatalogTier(value.chargeMode);
  const parameters: CatalogPriceParameters = {};
  for (const key of CATALOG_NUMERIC_PRICE_PARAMETERS) {
    if (value[key] !== null) parameters[key] = value[key];
  }
  if (value.hasMaxTravelMinutes) parameters.maxTravelMinutes = value.maxTravelMinutes;

  return {
    id: value.id,
    price: form.controls.price.pristine && previous?.price ? previous.price : mapPriceEditorForm(form.controls.price),
    label: form.controls.label.pristine && previous ? previous.label : normalizeText(value.label),
    primary: value.primary,
    billingPeriod: value.billingPeriod,
    quantityRange: tier ? { source: value.tierSource, min: requireCatalogValue(value.tierMin), max: value.tierMax } : null,
    chargeMode: value.chargeMode,
    status: value.status,
    parameters,
  };
}

export function createCatalogPricesForm(entries: CatalogPriceEntry[]) {
  const form = new FormArray(entries.map(createCatalogPriceForm));
  form.addValidators(() => {
    const values = form.getRawValue();
    const tiers = values.filter(({ chargeMode }) => isCatalogTier(chargeMode))
      .sort((a, b) => (a.tierMin ?? 0) - (b.tierMin ?? 0));
    const first = tiers[0];
    if (!first) return null;

    const valid = first.tierMin === 1 && tiers.at(-1)?.tierMax === null &&
      values.every(({ chargeMode }) => chargeMode !== 'selected') &&
      tiers.every((tier, index) => {
        const previous = tiers[index - 1];
        return tier.tierSource === first.tierSource && tier.billingPeriod === first.billingPeriod &&
          (tier.chargeMode === 'volume') === (first.chargeMode === 'volume') &&
          (!previous || (previous.tierMax !== null && tier.tierMin === previous.tierMax + 1));
      });
    return valid ? null : { catalogTierSequence: true };
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}
