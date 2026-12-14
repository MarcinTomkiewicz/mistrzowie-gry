import { inject } from '@angular/core';
import type { FormArray } from '@angular/forms';

import { COMMERCIAL_PRODUCT_KINDS } from '../../../../core/configs/commercial-pages.config';
import { CommercialPageCatalog } from '../../../../core/facades/commercial-pages/commercial-page-catalog';
import { createCommercialPageI18n } from '../../../../core/translations/commercial-pages.i18n';
import type { CommercialLayoutField } from '../../../../core/types/commercial-page-builder';
import type { CommercialProductOption } from '../../../../core/types/commercial-page-editor';
import type { createAdminCommercialPagesI18n } from '../admin-commercial-pages.i18n';
import { createCommercialCatalogI18n } from '../../admin-commercial-catalog/commercial-catalog.i18n';
import { createCommercialDescription } from '../../../../core/factories/commercial-product-editor-form.factory';
import {
  isCommercialProductCollectionBlockEditorForm, isCommercialRichTextBlockEditorForm,
} from '../../../../core/factories/commercial-block-editor-form.mapper';
import type {
  CommercialProductCollectionBlockEditorForm,
  CommercialProductFieldEditorForm,
} from '../../../../core/types/commercial-builder-block-editor-form';
import type { CommercialSectionEditorForm } from '../../../../core/types/commercial-page-editor-form';

export function groupCommercialProducts<T extends Pick<CommercialProductOption, 'kind'>>(
  options: T[], i18n: ReturnType<typeof createAdminCommercialPagesI18n>,
) {
  const labels = { product: i18n.commonLabels().products, addon: i18n.products().addons };
  return [...COMMERCIAL_PRODUCT_KINDS, null].map(kind => ({
    kind,
    label: kind === null ? i18n.commonValues().notAvailable : labels[kind],
    items: options.filter(option => option.kind === kind),
  })).filter(group => group.items.length > 0);
}

export function createCommercialReferenceOptions() {
  const catalog = inject(CommercialPageCatalog);
  const page = createCommercialPageI18n();
  const pricing = createCommercialCatalogI18n();
  return {
    catalog,
    fieldLabel(key: CommercialLayoutField['key']) {
      return key === 'meetings' || key === 'facilitators' ? pricing.ruleFields()[key] : page.productFieldLabel(key);
    },
    products(): CommercialProductOption[] {
      return catalog.form.controls.catalogReferences.controls.map(({ controls }, index) => {
        const item = catalog.item(controls.selection);
        const { priceVariantId, catalogId } = controls.selection.getRawValue();
        const variant = item && priceVariantId ? ' - ' + pricing.variantLabel(item.data.prices, priceVariantId) : '';
        return {
          value: controls.id.value, kind: item?.kind ?? null,
          label: `${index + 1}. ${item?.data.name ?? catalogId}${variant}`,
        };
      });
    },
    descriptions(id: string, emptyLabel?: string) {
      const descriptions = catalog.descriptions(id).map(entry => ({ value: entry.id, label: entry.name }));
      return emptyLabel === undefined ? descriptions : [{ value: null, label: emptyLabel }, ...descriptions];
    },
  };
}

export function hasCommercialDescriptionLink(sections: FormArray<CommercialSectionEditorForm>, id: string): boolean {
  return sections.controls.some(section => section.controls.blocks.controls.some(block =>
    isCommercialRichTextBlockEditorForm(block) && block.controls.linked.value &&
    block.controls.link.controls.productId.value === id));
}

export function removeCommercialProductReferences(
  sections: FormArray<CommercialSectionEditorForm>,
  productId: string,
): void {
  for (const section of sections.controls) {
    for (const block of section.controls.blocks.controls) {
      if (!isCommercialProductCollectionBlockEditorForm(block)) continue;

      const productIds = block.controls.productIds.getRawValue();
      if (!productIds.includes(productId)) continue;
      block.controls.productIds.setValue(productIds.filter(candidate => candidate !== productId));
      block.controls.productIds.markAsDirty();
      syncCommercialProductCollectionReferences(block);
    }
  }
}

export function syncCommercialProductCollectionReferences(
  form: CommercialProductCollectionBlockEditorForm,
): void {
  const collectionProductIds = new Set(
    form.controls.productIds.getRawValue(),
  );

  for (const field of form.controls.fields.controls) {
    const productIds = field.controls.productIds.getRawValue();
    const nextProductIds = productIds?.filter((productId) =>
      collectionProductIds.has(productId)
    ) ?? null;

    if (productIds && nextProductIds?.length !== productIds.length) {
      field.controls.productIds.setValue(nextProductIds);
      field.controls.productIds.markAsDirty();
    }

    syncCommercialProductFieldReferences(
      field,
      form.controls.productIds.getRawValue(),
    );
  }

  syncCommercialComparisonFieldReferences(form);
}

export function syncCommercialProductFieldReferences(
  field: CommercialProductFieldEditorForm,
  collectionProductIds: readonly string[],
): void {
  const visibleProductIds = new Set(
    field.controls.productIds.getRawValue() ?? collectionProductIds,
  );
  const descriptions = field.controls.descriptionRefs;
  const missing = new Set(field.controls.key.value === 'description' ? visibleProductIds : []);
  for (let index = descriptions.length - 1; index >= 0; index--) {
    if (!missing.delete(descriptions.at(index).controls.productId.value)) descriptions.removeAt(index);
  }
  for (const productId of missing) {
    descriptions.push(createCommercialDescription({ productId, descriptionId: null }));
  }
  const overrides = field.controls.labelOverrides;

  for (let index = overrides.length - 1; index >= 0; index -= 1) {
    const productId = overrides.at(index).controls.productId.getRawValue();
    if (visibleProductIds.has(productId)) continue;

    overrides.removeAt(index);
    overrides.markAsDirty();
  }
}

function syncCommercialComparisonFieldReferences(
  form: CommercialProductCollectionBlockEditorForm,
): void {
  const availableFieldIds = new Set(
    form.controls.fields.controls.map((field) =>
      field.controls.id.getRawValue()
    ),
  );

  for (const section of form.controls.presentation.controls.sections.controls) {
    const rows = section.controls.rows;

    for (let index = rows.length - 1; index >= 0; index -= 1) {
      const row = rows.at(index);
      const fieldIds = row.controls.fieldIds.getRawValue();
      const nextFieldIds = fieldIds.filter((fieldId) =>
        availableFieldIds.has(fieldId)
      );

      if (nextFieldIds.length === fieldIds.length) continue;

      if (nextFieldIds.length === 0) {
        rows.removeAt(index);
        rows.markAsDirty();
        continue;
      }

      row.controls.fieldIds.setValue(nextFieldIds);
      row.controls.fieldIds.markAsDirty();
    }
  }
}
