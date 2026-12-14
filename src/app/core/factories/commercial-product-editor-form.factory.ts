import { FormControl, FormGroup, Validators } from '@angular/forms';

import type { CommercialCatalogReference, CommercialDescriptionReference } from '../types/commercial-page-builder';
import type { CommercialDescriptionEditorForm } from '../types/commercial-builder-block-editor-form';
import type { CommercialProductEditorForm, CommercialReferenceForm } from '../types/commercial-page-editor-form';
import { createUuidFormControl } from './form-control.factory';

export function createCommercialSelection(ref?: CommercialCatalogReference): CommercialReferenceForm {
  return new FormGroup({
    catalogId: new FormControl(ref?.catalogId ?? '', { nonNullable: true, validators: Validators.required }),
    contextProductId: new FormControl(ref?.contextProductId ?? null),
    priceVariantId: new FormControl(ref?.priceVariantId ?? null),
    descriptionId: new FormControl(ref?.descriptionId ?? null),
  });
}

export function createCommercialProductEditorForm(ref?: CommercialCatalogReference): CommercialProductEditorForm {
  return new FormGroup({
    id: createUuidFormControl(ref?.id),
    selection: createCommercialSelection(ref),
  });
}

export function createCommercialDescription(
  ref?: CommercialDescriptionReference,
  required = false,
): CommercialDescriptionEditorForm {
  return new FormGroup({
    productId: new FormControl(ref?.productId ?? '', { nonNullable: true, validators: Validators.required }),
    descriptionId: new FormControl<string | null>(ref?.descriptionId ?? null, required ? Validators.required : null),
  });
}
