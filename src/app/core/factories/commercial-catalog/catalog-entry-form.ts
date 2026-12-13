import { FormControl, FormGroup, Validators } from '@angular/forms';

import type { CatalogAddonArea } from '../../configs/commercial-catalog.config';
import { catalogChargeModes, catalogQuantitySources, matchesIncludedVariant } from '../../domain/commercial-catalog/catalog-prices';
import {
  CATALOG_VARIANT_PARAMETER_KEYS, type CatalogAddon, type CatalogCategory, type CatalogIncludedQuantity,
  type CatalogItem, type CatalogPolicy, type CatalogProduct, type CatalogVariantParameterKey,
} from '../../types/commercial-catalog';
import type { CatalogServicePreset } from '../../types/catalog-service-parameters';
import { setControlEnabled } from '../../utils/form-controls';
import { createUuidFormControl } from '../form-control.factory';
import { createCatalogDescriptionsForm, mapCatalogDescriptionsForm } from './catalog-description-form';
import { catalogControl, catalogNumberControl, catalogTextControl, requireCatalogValue } from './catalog-form-fields';
import {
  createCatalogPriceForm, createCatalogPricesForm, hasCatalogParameter, mapCatalogPriceForm, syncCatalogPriceFields,
} from './catalog-price-form';
import { createRequiredCatalogNumber } from './catalog-service-form';
import { createCatalogServiceParametersForm, mapCatalogServiceParametersForm } from './catalog-service-parameter-form';

export function createCatalogCategoryForm(category: CatalogCategory | null) {
  return new FormGroup({
    id: createUuidFormControl(category?.id),
    name: catalogTextControl(category?.data.name ?? null, true),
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

export function createCatalogProductForm(
  product: CatalogProduct | null, initialCategoryId: string | null | undefined, presets: readonly CatalogServicePreset[],
) {
  const form = new FormGroup({
    ...createCatalogItemControls(product, presets),
    categoryId: new FormControl(product?.categoryId ?? initialCategoryId ?? null, { validators: [Validators.required] }),
  });
  form.addValidators(() => validateVariantPermissions(form.controls));
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export type CatalogProductForm = ReturnType<typeof createCatalogProductForm>;

export function mapCatalogProductForm(form: CatalogProductForm, product: CatalogProduct | null): CatalogProduct {
  return {
    id: form.controls.id.value,
    categoryId: requireCatalogValue(form.controls.categoryId.value),
    kind: 'product',
    data: {
      ...mapCatalogItemData(form.controls, product?.data),
      addonPolicy: null,
      classification: 'product',
    },
  };
}

export function createCatalogAddonForm(
  addon: CatalogAddon | null, area: CatalogAddonArea, presets: readonly CatalogServicePreset[],
) {
  const form = createCatalogAddonFields(addon, area, presets);
  syncCatalogAddonPolicy(form);
  return form;
}

export function createCatalogAddonFields(
  addon: CatalogAddon | null, area: CatalogAddonArea, presets: readonly CatalogServicePreset[],
) {
  const logistics = area === 'logistics';
  const policy = addon?.data.addonPolicy;
  const included = policy?.includedQuantity;
  const form = new FormGroup({
    ...createCatalogItemControls(addon, presets),
    classification: new FormControl<CatalogAddon['data']['classification'] | null>(
      addon?.data.classification ?? (logistics ? 'logistics' : null), Validators.required,
    ),
    addonPolicy: new FormGroup({
      availability: new FormControl<CatalogPolicy['availability'] | null>(policy?.availability ?? null, Validators.required),
      defaultSelected: catalogControl(policy?.defaultSelected ?? false),
      quantitySource: new FormControl<CatalogPolicy['quantitySource'] | null>(policy?.quantitySource ?? null, Validators.required),
      includedQuantity: new FormGroup({
        multiplier: createRequiredCatalogNumber(included?.multiplier ?? null),
        maxUnits: catalogNumberControl(included?.maxUnits ?? null),
        priceVariantId: new FormControl<string | null>(included?.priceVariantId ?? null),
        billingPeriod: new FormControl<CatalogIncludedQuantity['billingPeriod'] | null>(
          included?.billingPeriod ?? null, Validators.required,
        ),
      }),
    }),
  });
  form.addValidators(() => {
    const { classification, prices } = form.controls;
    const modes = catalogChargeModes(classification.value);
    return prices.controls.some(({ controls }) => !modes.includes(controls.chargeMode.value))
      ? { catalogChargeMode: true } : null;
  });
  form.addValidators(() => {
    const { addonPolicy, classification, prices } = form.controls;
    const { availability, quantitySource, includedQuantity } = addonPolicy.getRawValue();
    if (!classification.value || !availability) return null;
    if (logistics !== (classification.value === 'logistics')) return { catalogClassification: true };
    if (logistics && availability === 'included') return { catalogAvailability: true };
    if (quantitySource && !catalogQuantitySources(classification.value, availability).includes(quantitySource)) {
      return { catalogQuantitySource: true };
    }
    if (availability === 'included') {
      const { priceVariantId, billingPeriod } = includedQuantity;
      if (!matchesIncludedVariant(classification.value, prices.getRawValue(), priceVariantId, billingPeriod)) {
        return { catalogIncludedVariant: true };
      }
    }
    if (classification.value === 'standard' && availability === 'paid') return { catalogStandardPaid: true };
    if (availability === 'client_provided' && prices.length > 0) return { catalogClientProvidedPrices: true };
    return validateVariantPermissions(form.controls);
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export type CatalogAddonForm = ReturnType<typeof createCatalogAddonForm>;

export function syncCatalogAddonPolicy(form: CatalogAddonForm): void {
  const { classification, parameters, variantParameterKeys, addonPolicy } = form.controls;
  const { availability, defaultSelected, includedQuantity, quantitySource } = addonPolicy.controls;
  const logistics = classification.value === 'logistics';
  const available = availability.value !== null && availability.value !== 'unavailable';
  setControlEnabled(quantitySource, classification.value !== null && availability.value !== null);
  if (!available && defaultSelected.value) defaultSelected.setValue(false, { emitEvent: false });
  setControlEnabled(defaultSelected, available);
  setControlEnabled(includedQuantity, !logistics && availability.value === 'included');
  if (logistics) {
    classification.disable({ emitEvent: false });
    parameters.disable({ emitEvent: false });
    variantParameterKeys.disable({ emitEvent: false });
  }
}

export function mapCatalogAddonForm(form: CatalogAddonForm, addon: CatalogAddon | null): CatalogAddon {
  const { id, classification, addonPolicy } = form.controls;
  const { availability, defaultSelected, quantitySource, includedQuantity } = addonPolicy.getRawValue();
  return {
    id: id.value,
    kind: 'addon',
    categoryId: null,
    data: {
      ...mapCatalogItemData(form.controls, addon?.data),
      classification: requireCatalogValue(classification.value),
      addonPolicy: {
        availability: requireCatalogValue(availability),
        defaultSelected,
        quantitySource: requireCatalogValue(quantitySource),
        includedQuantity: availability === 'included' ? {
          ...includedQuantity,
          multiplier: requireCatalogValue(includedQuantity.multiplier),
          billingPeriod: requireCatalogValue(includedQuantity.billingPeriod),
        } : null,
      },
    },
  };
}

export function createCatalogMealTariffForm() {
  const form = new FormGroup(createCatalogItemControls(null, []));
  const variant = createCatalogPriceForm();
  variant.controls.billingPeriod.setValue('day');
  variant.controls.primary.setValue(true);
  variant.controls.price.controls.unit.setValue('day');
  form.controls.prices.push(variant);
  syncCatalogMealTariffForm(form);
  return form;
}

export type CatalogMealTariffForm = FormGroup<ReturnType<typeof createCatalogItemControls>>;

export function syncCatalogMealTariffForm(form: CatalogMealTariffForm): void {
  form.controls.parameters.disable({ emitEvent: false });
  const variant = form.controls.prices.at(0);
  syncCatalogPriceFields(variant);
  variant.controls.price.controls.type.disable({ emitEvent: false });
}

export function mapCatalogMealTariffForm(form: CatalogMealTariffForm, position: number): CatalogAddon {
  return {
    id: form.controls.id.value,
    kind: 'addon',
    categoryId: null,
    data: {
      ...mapCatalogItemData(form.controls, undefined),
      position,
      classification: 'logistics',
      addonPolicy: { availability: 'paid', defaultSelected: false, quantitySource: 'person_days', includedQuantity: null },
    },
  };
}

function createCatalogItemControls(item: CatalogItem | null, presets: readonly CatalogServicePreset[]) {
  const data = item?.data;
  return {
    id: createUuidFormControl(item?.id),
    name: catalogTextControl(data?.name ?? null, true),
    descriptions: createCatalogDescriptionsForm(data?.descriptions ?? []),
    variantParameterKeys: catalogControl<CatalogVariantParameterKey[]>(data ? [...data.variantParameterKeys] : []),
    prices: createCatalogPricesForm(data?.prices ?? []),
    parameters: createCatalogServiceParametersForm(data, presets),
    settlementPartyIds: catalogControl([...(data?.settlementPartyIds ?? [])]),
  };
}

function validateVariantPermissions({ prices, variantParameterKeys }: ReturnType<typeof createCatalogItemControls>) {
  const blocked = CATALOG_VARIANT_PARAMETER_KEYS.some((key) => !variantParameterKeys.value.includes(key) &&
    prices.controls.some((price) => hasCatalogParameter(price, key)));
  return blocked ? { catalogVariantPermissions: true } : null;
}

function mapCatalogItemData(
  controls: ReturnType<typeof createCatalogItemControls>, previous: CatalogItem['data'] | undefined,
) {
  const { name, descriptions, prices, parameters, settlementPartyIds } = controls;
  const previousPrices = new Map(previous?.prices.map((entry) => [entry.id, entry]));
  return {
    name: name.pristine && previous ? previous.name : name.value.trim(),
    position: previous?.position ?? 0,
    archived: previous?.archived ?? false,
    variantParameterKeys: controls.variantParameterKeys.getRawValue(),
    descriptions: mapCatalogDescriptionsForm(descriptions, previous?.descriptions ?? []),
    prices: prices.controls.map((entry) => mapCatalogPriceForm(entry, previousPrices.get(entry.controls.id.value))),
    ...mapCatalogServiceParametersForm(parameters),
    settlementPartyIds: settlementPartyIds.getRawValue(),
  };
}
