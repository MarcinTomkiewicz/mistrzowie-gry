import { FormControl, FormGroup, Validators } from '@angular/forms';

import type { CatalogAddon, CatalogCategory, CatalogItem, CatalogProduct } from '../../types/commercial-catalog';
import type { CatalogServicePreset } from '../../types/catalog-service-parameters';
import { setControlEnabled } from '../../utils/form-controls';
import { createUuidFormControl } from '../form-control.factory';
import { createCatalogDescriptionsForm, mapCatalogDescriptionsForm } from './catalog-description-form';
import { catalogControl, catalogNumberControl, catalogTextControl, requireCatalogValue } from './catalog-form-fields';
import { createCatalogPricesForm, mapCatalogPriceForm } from './catalog-price-form';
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
  return new FormGroup({
    ...createCatalogItemControls(product, presets),
    categoryId: new FormControl(product?.categoryId ?? initialCategoryId ?? null, { validators: [Validators.required] }),
  });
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

export function createCatalogAddonForm(addon: CatalogAddon, presets: readonly CatalogServicePreset[]) {
  const { classification, addonPolicy } = addon.data;
  const form = new FormGroup({
    ...createCatalogItemControls(addon, presets),
    classification: catalogControl(classification),
    addonPolicy: new FormGroup({
      availability: catalogControl(addonPolicy.availability),
      defaultSelected: catalogControl(addonPolicy.defaultSelected),
      quantitySource: catalogControl(addonPolicy.quantitySource),
      includedLimit: catalogNumberControl(addonPolicy.includedLimit),
    }),
  });
  form.addValidators(() => {
    const { addonPolicy, classification, prices } = form.controls;
    const availability = addonPolicy.controls.availability.value;
    if (classification.value === 'standard' && availability === 'paid') return { catalogStandardPaid: true };
    if (availability === 'client_provided' && prices.length > 0) return { catalogClientProvidedPrices: true };
    return null;
  });
  syncCatalogAddonPolicy(form);
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export type CatalogAddonForm = ReturnType<typeof createCatalogAddonForm>;

export function syncCatalogAddonPolicy(form: CatalogAddonForm): void {
  const { availability, defaultSelected, includedLimit } = form.controls.addonPolicy.controls;
  const available = availability.value !== 'unavailable';
  const included = availability.value === 'included';

  if (!available && defaultSelected.value) defaultSelected.reset(false, { emitEvent: false });
  if (!included && includedLimit.value !== null) includedLimit.reset(null, { emitEvent: false });
  setControlEnabled(defaultSelected, available);
  setControlEnabled(includedLimit, included);
}

export function mapCatalogAddonForm(form: CatalogAddonForm, addon: CatalogAddon): CatalogAddon {
  const { id, classification, addonPolicy } = form.controls;
  return {
    id: id.value,
    kind: 'addon',
    categoryId: null,
    data: {
      ...mapCatalogItemData(form.controls, addon.data),
      classification: classification.value,
      addonPolicy: addonPolicy.getRawValue(),
    },
  };
}

function createCatalogItemControls(item: CatalogItem | null, presets: readonly CatalogServicePreset[]) {
  const data = item?.data;
  return {
    id: createUuidFormControl(item?.id),
    name: catalogTextControl(data?.name ?? null, true),
    descriptions: createCatalogDescriptionsForm(data?.descriptions ?? []),
    prices: createCatalogPricesForm(data?.prices ?? []),
    parameters: createCatalogServiceParametersForm(data, presets),
    settlementPartyIds: catalogControl([...(data?.settlementPartyIds ?? [])]),
  };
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
    descriptions: mapCatalogDescriptionsForm(descriptions, previous?.descriptions ?? []),
    prices: prices.controls.map((entry) => mapCatalogPriceForm(entry, previousPrices.get(entry.controls.id.value))),
    ...mapCatalogServiceParametersForm(parameters),
    settlementPartyIds: settlementPartyIds.getRawValue(),
  };
}
