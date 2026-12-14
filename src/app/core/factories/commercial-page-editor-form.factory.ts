import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';

import type { CommercialPageEditorDocument } from '../types/commercial-page-editor';
import type {
  CommercialPageEditorForm, CommercialProductEditorForm, CommercialSectionEditorForm,
} from '../types/commercial-page-editor-form';
import { compareByPosition } from '../utils/compare-by-position';
import { setControlEnabled } from '../utils/form-controls';
import { normalizeText } from '../utils/normalize-text';
import {
  isCommercialCardsBlockEditorForm, isCommercialProductCollectionBlockEditorForm, isCommercialRichTextBlockEditorForm,
} from './commercial-block-editor-form.mapper';
import {
  syncCommercialProductCollectionPresentationControls, syncCommercialRichTextControls,
} from './commercial-block-editor-form.factory';
import { syncCommercialCardControls } from './commercial-block-item-editor-form.factory';
import { mapCommercialItems } from './commercial-layout.mapper';
import { createCommercialProductEditorForm } from './commercial-product-editor-form.factory';
import { createCommercialSectionEditorForm, mapCommercialSectionEditorForm } from './commercial-section-editor-form.factory';

export function createCommercialPageEditorForm(): CommercialPageEditorForm {
  return new FormGroup({
    metadata: new FormGroup({
      slug: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)],
      }),
      heading: new FormControl<string | null>(null),
      menuLabel: new FormControl<string | null>(null),
      lead: new FormControl<string | null>(null),
      categoryId: new FormControl<string | null>(null),
    }),
    seo: new FormGroup({
      title: new FormControl<string | null>(null),
      description: new FormControl<string | null>(null),
      ogTitle: new FormControl<string | null>(null),
      ogDescription: new FormControl<string | null>(null),
    }),
    catalogReferences: new FormArray<CommercialProductEditorForm>([]),
    sections: new FormArray<CommercialSectionEditorForm>([]),
  });
}

export function resetCommercialPageEditorForm(
  form: CommercialPageEditorForm,
  document: CommercialPageEditorDocument,
): void {
  const { catalogReferences, sections, seo, ...metadata } = document;
  const controls = form.controls;
  const silent = { emitEvent: false };
  controls.catalogReferences.clear(silent);
  controls.sections.clear(silent);
  form.reset({ metadata, seo }, silent);
  controls.catalogReferences.push([...catalogReferences].sort(compareByPosition).map(createCommercialProductEditorForm), silent);
  controls.sections.push([...sections].sort(compareByPosition).map(createCommercialSectionEditorForm), silent);
  form.markAsPristine();
  form.markAsUntouched();
}

export function mapCommercialPageEditorFormToDocument(
  form: CommercialPageEditorForm,
  original: CommercialPageEditorDocument,
): CommercialPageEditorDocument {
  const { metadata, seo, catalogReferences, sections } = form.controls;
  return {
    ...metadata.getRawValue(),
    menuLabel: metadata.controls.menuLabel.pristine ? original.menuLabel : normalizeText(metadata.controls.menuLabel.value),
    seo: seo.getRawValue(),
    catalogReferences: mapCommercialItems(catalogReferences.controls, original.catalogReferences, (ref, position) => ({
      id: ref.controls.id.value, position, ...ref.controls.selection.getRawValue(), descriptionId: null,
    })),
    sections: mapCommercialItems(sections.controls, original.sections, mapCommercialSectionEditorForm),
  };
}

export function setCommercialPageEditorEnabled(form: CommercialPageEditorForm, enabled: boolean, offer: boolean): void {
  setControlEnabled(form, enabled);
  if (!enabled) return;
  setControlEnabled(form.controls.metadata.controls.categoryId, offer);
  for (const section of form.controls.sections.controls) {
    for (const block of section.controls.blocks.controls) {
      if (isCommercialCardsBlockEditorForm(block)) {
        block.controls.items.controls.forEach(syncCommercialCardControls);
      } else if (isCommercialRichTextBlockEditorForm(block)) {
        syncCommercialRichTextControls(block);
      } else if (isCommercialProductCollectionBlockEditorForm(block)) {
        syncCommercialProductCollectionPresentationControls(block);
      }
    }
  }
}
