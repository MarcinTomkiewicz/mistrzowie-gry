import { FormControl, FormGroup, Validators } from '@angular/forms';

import type { CatalogCategory, CatalogProduct } from '../../types/commercial-catalog';
import type { CatalogServicePreset } from '../../types/catalog-service-parameters';
import { createUuidFormControl } from '../form-control.factory';
import { createCatalogDescriptionsForm, mapCatalogDescriptionsForm } from './catalog-description-form';
import { catalogControl, catalogTextControl, requireCatalogValue } from './catalog-form-fields';
import { createCatalogPricesForm, mapCatalogPriceForm } from './catalog-price-form';
import { createCatalogProductParametersForm, mapCatalogProductParametersForm } from './catalog-product-parameter-form';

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
  const data = product?.data;
  return new FormGroup({
    id: createUuidFormControl(product?.id),
    categoryId: new FormControl(product?.categoryId ?? initialCategoryId ?? null, { validators: [Validators.required] }),
    name: catalogTextControl(data?.name ?? null, true),
    descriptions: createCatalogDescriptionsForm(data?.descriptions ?? []),
    prices: createCatalogPricesForm(data?.prices ?? []),
    parameters: createCatalogProductParametersForm(data, presets),
    settlementPartyIds: catalogControl([...(data?.settlementPartyIds ?? [])]),
  });
}

export type CatalogProductForm = ReturnType<typeof createCatalogProductForm>;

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
      descriptions: mapCatalogDescriptionsForm(controls.descriptions, previous?.descriptions ?? []),
      prices: controls.prices.controls.map((entry) => mapCatalogPriceForm(entry, previousPrices.get(entry.controls.id.value))),
      ...mapCatalogProductParametersForm(controls.parameters),
      settlementPartyIds: value.settlementPartyIds,
      addonPolicy: null,
      classification: 'product',
    },
  };
}
