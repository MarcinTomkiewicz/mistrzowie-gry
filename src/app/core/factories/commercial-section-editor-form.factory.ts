import { FormArray, FormControl, FormGroup } from '@angular/forms';

import type { CommercialEditorSection } from '../types/commercial-page-editor';
import type { CommercialSectionEditorForm } from '../types/commercial-page-editor-form';
import { compareByPosition } from '../utils/compare-by-position';
import { mapCommercialItems } from './commercial-layout.mapper';
import { createCommercialBlockEditorForm } from './commercial-block-editor-form.factory';
import { mapCommercialPageBlockEditorForm } from './commercial-block-editor-form.mapper';
import { createUuidFormControl } from './form-control.factory';

export function createCommercialSectionEditorForm(
  section: CommercialEditorSection | null = null,
): CommercialSectionEditorForm {
  return new FormGroup({
    id: createUuidFormControl(section?.id),
    heading: new FormControl(section?.heading ?? null),
    lead: new FormControl(section?.lead ?? null),
    surface: new FormControl(section?.presentation.surface ?? 'plain', {
      nonNullable: true,
    }),
    textAlign: new FormControl(section?.presentation.textAlign ?? 'left', {
      nonNullable: true,
    }),
    blocks: new FormArray(
      section
        ? [...section.blocks]
            .sort(compareByPosition)
            .map(createCommercialBlockEditorForm)
        : [],
    ),
  });
}

export function mapCommercialSectionEditorForm(
  form: CommercialSectionEditorForm,
  position: number,
  previous?: CommercialEditorSection,
): CommercialEditorSection {
  const value = form.getRawValue();

  return {
    id: value.id,
    position,
    heading: value.heading,
    lead: value.lead,
    presentation: {
      surface: value.surface,
      textAlign: value.textAlign,
    },
    blocks: mapCommercialItems(form.controls.blocks.controls, previous?.blocks ?? [], mapCommercialPageBlockEditorForm),
  };
}
