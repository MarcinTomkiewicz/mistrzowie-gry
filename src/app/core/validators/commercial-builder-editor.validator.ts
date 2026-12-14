import type { ValidatorFn } from '@angular/forms';

import {
  isCommercialCardsBlockEditorForm, isCommercialProductCollectionBlockEditorForm, isCommercialRichTextBlockEditorForm,
} from '../factories/commercial-block-editor-form.mapper';
import type {
  CommercialProductCollectionBlockEditorForm, CommercialProductFieldEditorForm,
} from '../types/commercial-builder-block-editor-form';
import type { CommercialPageEditorForm, CommercialReferenceForm } from '../types/commercial-page-editor-form';

export function commercialReferencesValidator(
  form: CommercialPageEditorForm,
  valid: (selection: CommercialReferenceForm) => boolean,
  validDescription: (productId: string, id: string | null) => boolean,
): ValidatorFn {
  return () => {
    const { catalogReferences, sections } = form.controls;
    const ids = new Set(catalogReferences.controls.map(ref => ref.controls.id.value));
    if (ids.size !== catalogReferences.length || catalogReferences.controls.some(({ controls }) =>
      controls.id.value === controls.selection.controls.catalogId.value || !valid(controls.selection))) {
      return { commercialReferences: true };
    }

    for (const section of sections.controls) {
      for (const block of section.controls.blocks.controls) {
        if (isCommercialCardsBlockEditorForm(block)) {
          if (block.controls.items.controls.some(({ controls }) => controls.catalog.value &&
            (controls.id.value === controls.selection.controls.catalogId.value || !valid(controls.selection)))) {
            return { commercialCard: true };
          }
        } else if (isCommercialRichTextBlockEditorForm(block) && block.controls.linked.value) {
          const { productId, descriptionId } = block.controls.link.getRawValue();
          if (!ids.has(productId) || !descriptionId || !validDescription(productId, descriptionId)) {
            return { commercialDescription: true };
          }
        } else if (isCommercialProductCollectionBlockEditorForm(block)) {
          if (block.controls.productIds.value.some(id => !ids.has(id))) return { commercialStaleProductReference: true };
          for (const field of block.controls.fields.controls) {
            if (field.controls.descriptionRefs.controls.some(ref => {
              const { productId, descriptionId } = ref.getRawValue();
              return !validDescription(productId, descriptionId);
            })) return { commercialDescription: true };
          }
        }
      }
    }
    return null;
  };
}

export function commercialProductFieldValidator(field: CommercialProductFieldEditorForm): ValidatorFn {
  return () => {
    const ids = field.controls.labelOverrides.controls.map(entry => entry.controls.productId.value);
    return new Set(ids).size === ids.length ? null : { commercialDuplicateLabelOverride: true };
  };
}

export function commercialProductCollectionValidator(form: CommercialProductCollectionBlockEditorForm): ValidatorFn {
  return () => {
    const { productIds, fields, presentation } = form.getRawValue();
    const selected = new Set(productIds);
    const fieldIds = new Set(fields.map(field => field.id));
    if (selected.size !== productIds.length || fieldIds.size !== fields.length) return { commercialStaleProductReference: true };

    for (const field of fields) {
      const applicable = field.productIds ?? productIds;
      const visible = new Set(applicable);
      const descriptions = new Set(field.descriptionRefs.map(entry => entry.productId));
      if (applicable.length !== visible.size || applicable.some(id => !selected.has(id)) ||
          field.labelOverrides.some(entry => !selected.has(entry.productId)) ||
          descriptions.size !== field.descriptionRefs.length ||
          (field.key === 'description'
            ? descriptions.size !== visible.size || applicable.some(id => !descriptions.has(id))
            : descriptions.size > 0)) return { commercialStaleProductReference: true };
    }

    if (presentation.type === 'comparison_table' && presentation.sections.some(section => section.rows.some(row =>
      !row.fieldIds.length || new Set(row.fieldIds).size !== row.fieldIds.length ||
      row.fieldIds.some(id => !fieldIds.has(id))))) return { commercialComparison: true };
    return null;
  };
}
