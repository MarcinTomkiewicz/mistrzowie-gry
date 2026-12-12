import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';

import { isCatalogTier, isReferenceSource, tierUnit, validCatalogTierSequence } from '../../domain/commercial-catalog/catalog-prices';
import {
  CATALOG_MAX_AMOUNT, CATALOG_MAX_TEXT, CATALOG_NUMERIC_PRICE_PARAMETERS,
  type CatalogBillingPeriod, type CatalogChargeMode, type CatalogPriceEntry,
  type CatalogPriceParameters, type CatalogPriceStatus, type CatalogTierSource, type CatalogVariantParameterKey,
} from '../../types/commercial-catalog';
import { setControlEnabled } from '../../utils/form-controls';
import { normalizeText } from '../../utils/normalize-text';
import { pricePrecisionValidator } from '../../validators/price.validator';
import { createUuidFormControl } from '../form-control.factory';
import { createPriceEditorForm, mapPriceEditorForm } from '../price-editor-form.factory';
import {
  catalogControl, catalogNumberControl, catalogRangeIsValid, catalogTextControl, requireCatalogValue,
} from './catalog-form-fields';
import { createCatalogFrequencyForm, mapCatalogFrequencyForm, syncCatalogFrequencyForm } from './catalog-service-form';

export function createCatalogPriceForm(entry?: CatalogPriceEntry) {
  const parameters = entry?.parameters ?? {};
  const chargeMode = entry?.chargeMode ?? 'selected';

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
    chargeMode: catalogControl<CatalogChargeMode>(chargeMode),
    status: catalogControl<CatalogPriceStatus>(entry?.status ?? 'active'),
    tierSource: catalogControl<CatalogTierSource>(entry?.quantityRange?.source ?? 'facilitators'),
    tierMin: catalogNumberControl(entry?.quantityRange?.min ?? null),
    tierMax: catalogNumberControl(entry?.quantityRange?.max ?? null),
    durationMinutes: catalogNumberControl(parameters.durationMinutes ?? null),
    meetingCount: catalogNumberControl(parameters.meetingCount ?? null),
    frequency: createCatalogFrequencyForm(parameters.frequency ?? null),
    sourceVariantId: new FormControl<string | null>(
      entry?.chargeMode === 'reference' ? entry.referenceCalculation.sourceVariantId : null, Validators.required,
    ),
    price,
  });
  form.addValidators(() => {
    const value = form.getRawValue();
    if (value.chargeMode !== 'selected' && value.status !== 'active') return { catalogInactive: true };
    if (isCatalogTier(value.chargeMode)) {
      const { billingPeriod, tierMin, tierMax, tierSource } = value;
      const validTier = billingPeriod && tierMin !== null && catalogRangeIsValid(tierMin, tierMax) &&
        value.price.type === 'fixed' &&
        (value.chargeMode === 'flat' || value.price.unit === tierUnit(tierSource));
      if (!validTier) return { catalogTier: true };
    }

    return null;
  });
  syncCatalogPriceFields(form);
  return form;
}

export type CatalogPriceForm = ReturnType<typeof createCatalogPriceForm>;

export function syncCatalogPriceFields(form: CatalogPriceForm): void {
  const fields = form.controls;
  const mode = fields.chargeMode.value;
  const tier = isCatalogTier(mode);
  const fixedUnit = tier && mode !== 'flat';
  const { type, unit } = fields.price.controls;
  const reference = mode === 'reference';
  const selected = mode === 'selected';
  setControlEnabled(fields.sourceVariantId, reference);
  if (fields.price.disabled !== reference) setControlEnabled(fields.price, !reference);
  setControlEnabled(fields.status, selected);
  setControlEnabled(fields.billingPeriod, !reference);
  setControlEnabled(fields.primary, !reference && fields.status.value === 'active');
  if (fields.primary.disabled) fields.primary.setValue(false, { emitEvent: false });
  if (reference) fields.billingPeriod.setValue('session', { emitEvent: false });
  for (const control of [fields.tierSource, fields.tierMin, fields.tierMax]) setControlEnabled(control, tier);
  for (const key of CATALOG_NUMERIC_PRICE_PARAMETERS) setControlEnabled(fields[key], selected);
  if (fields.frequency.enabled !== selected) setControlEnabled(fields.frequency, selected);
  if (selected) syncCatalogFrequencyForm(fields.frequency);
  if (tier) {
    if (type.value !== 'fixed') {
      type.setValue('fixed');
      type.markAsDirty();
    }
    const requiredUnit = tierUnit(fields.tierSource.value);
    if (fixedUnit && unit.value !== requiredUnit) {
      unit.setValue(requiredUnit);
      unit.markAsDirty();
    }
  }
  if (!reference) {
    setControlEnabled(type, !tier);
    setControlEnabled(unit, !fixedUnit);
  }
  form.updateValueAndValidity();
}

function validCatalogMoney(control: FormControl<number | null>): boolean {
  const value = control.value;
  return value !== null && value <= CATALOG_MAX_AMOUNT && pricePrecisionValidator(control) === null;
}

export function hasCatalogParameter(form: CatalogPriceForm, key: CatalogVariantParameterKey): boolean {
  const fields = form.controls;
  return fields.chargeMode.value === 'selected' &&
    (key === 'frequency' ? fields.frequency.controls.included.value : fields[key].value !== null);
}

export function mapCatalogPriceForm(form: CatalogPriceForm, previous?: CatalogPriceEntry): CatalogPriceEntry {
  const value = form.getRawValue();
  const label = form.controls.label.pristine && previous ? previous.label : normalizeText(value.label);
  if (value.chargeMode === 'reference') {
    return {
      id: value.id, label, chargeMode: 'reference', price: null, status: 'active', primary: false,
      billingPeriod: 'session', quantityRange: null, parameters: {},
      referenceCalculation: { sourceVariantId: requireCatalogValue(value.sourceVariantId), method: 'per_meeting' },
    };
  }

  const parameters: CatalogPriceParameters = {};
  if (value.chargeMode === 'selected') {
    for (const key of CATALOG_NUMERIC_PRICE_PARAMETERS) {
      if (value[key] !== null) parameters[key] = value[key];
    }
    const frequency = mapCatalogFrequencyForm(form.controls.frequency);
    if (frequency !== null) parameters.frequency = frequency;
  }
  // Tier controls can be dirty even when disabled and excluded from the group's dirty state.
  const price = form.controls.price;
  const unchanged = Object.values(price.controls).every((control) => control.pristine);
  return {
    id: value.id,
    label,
    price: unchanged && previous?.price ? previous.price : mapPriceEditorForm(price),
    primary: value.primary,
    billingPeriod: value.billingPeriod,
    quantityRange: isCatalogTier(value.chargeMode)
      ? { source: value.tierSource, min: requireCatalogValue(value.tierMin), max: value.tierMax } : null,
    chargeMode: value.chargeMode,
    status: value.status,
    parameters,
  };
}

export function createCatalogPricesForm(entries: CatalogPriceEntry[]) {
  const form = new FormArray(entries.map(createCatalogPriceForm));
  form.addValidators(() => {
    const values = form.getRawValue();
    const sources = new Set(values.filter(isReferenceSource).map(({ id }) => id));
    const broken = values.find(({ chargeMode, sourceVariantId }) =>
      chargeMode === 'reference' && (sourceVariantId === null || !sources.has(sourceVariantId)));
    if (broken) return { catalogReferenceSource: broken.id };
    return validCatalogTierSequence(values) ? null : { catalogTierSequence: true };
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export function catalogVariantOptions(
  prices: FormArray<CatalogPriceForm>, eligible: typeof isReferenceSource, variantLabel: string,
) {
  return prices.controls.flatMap((form, index) => {
    const variant = form.getRawValue();
    return eligible(variant) && !form.controls.price.invalid
      ? [{ value: variant.id, label: `${index + 1}. ${variant.label || variantLabel}` }] : [];
  });
}
