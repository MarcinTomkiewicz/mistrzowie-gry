import type { CommercialLayoutCollection } from '../types/commercial-page-builder';
import type { CommercialProductCollectionBlockEditorForm } from '../types/commercial-builder-block-editor-form';
import { normalizeText } from '../utils/normalize-text';
import { mapCommercialItems } from './commercial-layout.mapper';

export function mapCommercialProductCollectionBlockEditorForm(
  form: CommercialProductCollectionBlockEditorForm,
  position: number,
  original?: CommercialLayoutCollection,
): CommercialLayoutCollection {
  const { id, productIds, fields, presentation } = form.controls;
  const base = {
    id: id.value,
    position,
    type: form.controls.type.value,
    productIds: productIds.value,
    fields: mapCommercialItems(fields.controls, original?.fields ?? [], (field, position, previous) => ({
      ...field.getRawValue(),
      position,
      label: field.controls.label.pristine && previous ? previous.label : normalizeText(field.controls.label.value),
    })),
  };
  const { type, orientation, columns, sections } = presentation.controls;
  switch (type.value) {
    case 'cards':
      return { ...base, presentation: { type: type.value, orientation: orientation.value, columns: columns.value } };
    case 'table':
      return { ...base, presentation: { type: type.value } };
    case 'comparison_table': {
      const groups = original?.presentation.type === type.value ? original.presentation.sections : [];
      return {
        ...base,
        presentation: {
          type: type.value,
          sections: mapCommercialItems(sections.controls, groups, (section, position, group) => ({
            id: section.controls.id.value, position, heading: section.controls.heading.value,
            rows: mapCommercialItems(section.controls.rows.controls, group?.rows ?? [],
              (row, position) => ({ ...row.getRawValue(), position })),
          })),
        },
      };
    }
  }
}
