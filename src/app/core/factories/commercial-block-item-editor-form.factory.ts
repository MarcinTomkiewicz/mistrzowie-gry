import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';

import type {
  CommercialButton,
  CommercialLayoutField,
  CommercialComparisonRow,
  CommercialComparisonSection,
  CommercialFaqEntry,
  CommercialTableColumn,
  CommercialTableRow,
} from '../types/commercial-page-builder';
import type {
  CommercialButtonEditorForm,
  CommercialCardEditorForm,
  CommercialComparisonRowEditorForm,
  CommercialComparisonSectionEditorForm,
  CommercialFaqEntryEditorForm,
  CommercialProductFieldEditorForm,
  CommercialProductLabelOverrideEditorForm,
  CommercialTableCellEditorForm,
  CommercialTableColumnEditorForm,
  CommercialTableRowEditorForm,
} from '../types/commercial-builder-block-editor-form';
import { compareByPosition } from '../utils/compare-by-position';
import { setControlEnabled } from '../utils/form-controls';
import { commercialProductFieldValidator } from '../validators/commercial-builder-editor.validator';
import { internalRouteValidator } from '../validators/internal-route.validator';
import { requiredTrimmedValidator } from '../validators/required-trimmed.validator';
import type { CommercialEditorCard } from '../types/commercial-page-editor';
import { createCommercialDescription, createCommercialSelection } from './commercial-product-editor-form.factory';
import {
  createRichContentEditorControl,
  createRichContentInlineEditorControl,
} from './rich-content-editor-form.factory';
import { createUuidFormControl } from './form-control.factory';

export function createCommercialButtonEditorForm(
  button: CommercialButton | null = null,
): CommercialButtonEditorForm {
  return new FormGroup({
    id: createUuidFormControl(button?.id),
    label: requiredTextControl(button?.label),
    route: new FormControl(button?.route ?? '', {
      nonNullable: true,
      validators: [
        requiredTrimmedValidator(),
        internalRouteValidator,
      ],
    }),
    appearance: new FormControl(button?.appearance ?? 'primary', {
      nonNullable: true,
    }),
    iconKey: new FormControl(button?.iconKey ?? null),
  });
}

export function createCommercialCardEditorForm(
  card: CommercialEditorCard | null = null,
): CommercialCardEditorForm {
  const ref = card && 'catalogId' in card ? card : undefined;
  const plain = card && 'title' in card ? card : undefined;
  const form = new FormGroup({
    id: createUuidFormControl(card?.id),
    catalog: new FormControl(!!ref, { nonNullable: true }),
    selection: createCommercialSelection(ref),
    title: requiredTextControl(plain?.title),
    body: createRichContentEditorControl(plain?.body ?? null, false),
  });
  syncCommercialCardControls(form);
  return form;
}

export function syncCommercialCardControls(form: CommercialCardEditorForm): void {
  const { catalog, selection, title, body } = form.controls;
  setControlEnabled(selection, catalog.value);
  setControlEnabled(title, !catalog.value);
  setControlEnabled(body, !catalog.value);
}

export function createCommercialProductFieldEditorForm(
  field: CommercialLayoutField | null = null,
): CommercialProductFieldEditorForm {
  const form = new FormGroup(
    {
      id: createUuidFormControl(field?.id),
      key: new FormControl(field?.key ?? 'name', { nonNullable: true }),
      label: new FormControl(field?.label ?? null),
      productIds: new FormControl(field?.productIds ?? null),
      descriptionRefs: new FormArray((field?.descriptionRefs ?? []).map(ref => createCommercialDescription(ref))),
      labelOverrides: new FormArray(
        (field?.labelOverrides ?? []).map(
          ({ productId, label }) =>
            createCommercialProductLabelOverrideEditorForm(productId, label),
        ),
      ),
    },
  );
  form.setValidators(commercialProductFieldValidator(form));
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export function createCommercialProductLabelOverrideEditorForm(
  productId = '',
  label = '',
): CommercialProductLabelOverrideEditorForm {
  return new FormGroup({
    productId: new FormControl(productId, {
      nonNullable: true,
      validators: [requiredTrimmedValidator()],
    }),
    label: requiredTextControl(label),
  });
}

export function createCommercialComparisonSectionEditorForm(
  section: CommercialComparisonSection | null = null,
): CommercialComparisonSectionEditorForm {
  return new FormGroup({
    id: createUuidFormControl(section?.id),
    heading: new FormControl(section?.heading ?? null),
    rows: new FormArray(
      section
        ? [...section.rows]
            .sort(compareByPosition)
            .map(createCommercialComparisonRowEditorForm)
        : [],
    ),
  });
}

export function createCommercialComparisonRowEditorForm(
  row: CommercialComparisonRow | null = null,
): CommercialComparisonRowEditorForm {
  return new FormGroup({
    id: createUuidFormControl(row?.id),
    label: requiredTextControl(row?.label),
    fieldIds: new FormControl(row?.fieldIds ?? [], {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });
}

export function createCommercialTableColumnEditorForm(
  column: CommercialTableColumn | null = null,
): CommercialTableColumnEditorForm {
  return new FormGroup({
    id: createUuidFormControl(column?.id),
    label: requiredTextControl(column?.label),
  });
}

export function createCommercialTableCellEditorForm(
  columnId: string,
  row: CommercialTableRow | null = null,
): CommercialTableCellEditorForm {
  const cell = row?.cells.find((candidate) => candidate.columnId === columnId);

  return new FormGroup({
    columnId: new FormControl(columnId, { nonNullable: true }),
    content: createRichContentEditorControl(
      cell?.content ?? null,
      true,
    ),
  });
}

export function createCommercialTableRowEditorForm(
  columnIds: string[],
  row: CommercialTableRow | null = null,
): CommercialTableRowEditorForm {
  return new FormGroup({
    id: createUuidFormControl(row?.id),
    cells: new FormArray(
      columnIds.map((columnId) =>
        createCommercialTableCellEditorForm(columnId, row),
      ),
      { validators: [Validators.required] },
    ),
  });
}

export function createCommercialFaqEntryEditorForm(
  item: CommercialFaqEntry | null = null,
): CommercialFaqEntryEditorForm {
  return new FormGroup({
    id: createUuidFormControl(item?.id),
    question: createRichContentInlineEditorControl(item?.question ?? []),
    answer: createRichContentEditorControl(item?.answer ?? null, true),
  });
}

function requiredTextControl(value?: string) {
  return new FormControl(value ?? '', {
    nonNullable: true,
    validators: [requiredTrimmedValidator()],
  });
}
