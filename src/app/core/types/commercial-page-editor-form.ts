import type { FormArray, FormControl, FormGroup } from '@angular/forms';
import type { CommercialPageBlockEditorForm } from './commercial-builder-block-editor-form';
import type {
  CommercialCatalogReference, CommercialPageDocumentFields, CommercialSectionSurface, CommercialTextAlign,
} from './commercial-page-builder';

type TextControls<T> = { [K in keyof T]: FormControl<T[K]> };

export type CommercialPageMetadataEditorForm = FormGroup<TextControls<Omit<CommercialPageDocumentFields, 'seo'>>>;
export type CommercialPageSeoEditorForm = FormGroup<TextControls<CommercialPageDocumentFields['seo']>>;

export type CommercialReferenceForm = FormGroup<TextControls<Omit<CommercialCatalogReference, 'id' | 'position'>>>;
export type CommercialProductEditorForm = FormGroup<{
  id: FormControl<string>;
  selection: CommercialReferenceForm;
}>;

export type CommercialSectionEditorForm = FormGroup<{
  id: FormControl<string>;
  heading: FormControl<string | null>;
  lead: FormControl<string | null>;
  surface: FormControl<CommercialSectionSurface>;
  textAlign: FormControl<CommercialTextAlign>;
  blocks: FormArray<CommercialPageBlockEditorForm>;
}>;

export type CommercialPageEditorForm = FormGroup<{
  metadata: CommercialPageMetadataEditorForm;
  seo: CommercialPageSeoEditorForm;
  catalogReferences: FormArray<CommercialProductEditorForm>;
  sections: FormArray<CommercialSectionEditorForm>;
}>;
