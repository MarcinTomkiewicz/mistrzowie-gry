import type { CommercialEditorBlock } from '../types/commercial-page-editor';
import type {
  CommercialButtonsBlockEditorForm,
  CommercialCardsBlockEditorForm,
  CommercialFaqBlockEditorForm,
  CommercialPageBlockEditorForm,
  CommercialProductCollectionBlockEditorForm,
  CommercialRichTextBlockEditorForm,
  CommercialTableBlockEditorForm,
} from '../types/commercial-builder-block-editor-form';
import { mapCommercialItems } from './commercial-layout.mapper';
import { mapRichContentEditorControl, mapRichContentInlineEditorControl } from './rich-content-editor-form.factory';
import { mapCommercialProductCollectionBlockEditorForm } from './commercial-product-collection-editor-form.mapper';

export function mapCommercialPageBlockEditorForm(
  form: CommercialPageBlockEditorForm,
  position: number,
  previous?: CommercialEditorBlock,
): CommercialEditorBlock {
  const base = { id: form.controls.id.value, position };

  if (isCommercialRichTextBlockEditorForm(form)) {
    const { linked, link, content } = form.controls;
    if (linked.value) {
      const { productId, descriptionId } = link.getRawValue();
      if (!descriptionId) throw new TypeError('Missing linked description');
      return { ...base, type: 'rich_text', content: { productId, descriptionId } };
    }
    const original = previous?.type === 'rich_text' && 'sections' in previous.content ? previous.content : null;
    return {
      ...base, type: 'rich_text',
      content: original && content.pristine ? original : mapRichContentEditorControl(content, true),
    };
  }

  if (isCommercialButtonsBlockEditorForm(form)) {
    const original = previous?.type === 'buttons' ? previous.buttons : [];
    return {
      ...base, type: 'buttons', presentation: form.controls.presentation.getRawValue(),
      buttons: mapCommercialItems(form.controls.buttons.controls, original,
        (button, position) => ({ ...button.getRawValue(), position })),
    };
  }

  if (isCommercialCardsBlockEditorForm(form)) {
    const original = previous?.type === 'cards' ? previous.items : [];
    return {
      ...base, type: 'cards', presentation: form.controls.presentation.getRawValue(),
      items: mapCommercialItems(form.controls.items.controls, original, (card, position, item) => {
        const { id, catalog, selection, title, body } = card.controls;
        if (catalog.value) return { id: id.value, position, ...selection.getRawValue() };
        return {
          id: id.value, position, title: title.value,
          body: item && 'body' in item && body.pristine ? item.body : mapRichContentEditorControl(body, false),
        };
      }),
    };
  }

  if (isCommercialProductCollectionBlockEditorForm(form)) {
    return mapCommercialProductCollectionBlockEditorForm(
      form, position, previous?.type === 'product_collection' ? previous : undefined,
    );
  }

  if (isCommercialTableBlockEditorForm(form)) {
    const original = previous?.type === 'table' ? previous : undefined;
    return {
      ...base, type: 'table',
      columns: mapCommercialItems(form.controls.columns.controls, original?.columns ?? [],
        (column, position) => ({ ...column.getRawValue(), position })),
      rows: mapCommercialItems(form.controls.rows.controls, original?.rows ?? [], (row, position, source) => {
        const oldCells = new Map(source?.cells.map((cell, index) => [cell.columnId, { cell, index }]));
        const cells = row.controls.cells.controls.map(({ controls }) => {
          const columnId = controls.columnId.value;
          const previous = oldCells.get(columnId);
          return previous && controls.content.pristine ? previous.cell
            : { columnId, content: mapRichContentEditorControl(controls.content, true) };
        });
        const order = (id: string) => oldCells.get(id)?.index ?? oldCells.size;
        return { id: row.controls.id.value, position, cells: cells.sort((a, b) => order(a.columnId) - order(b.columnId)) };
      }),
    };
  }

  if (isCommercialFaqBlockEditorForm(form)) {
    const original = previous?.type === 'faq' ? previous.items : [];
    return {
      ...base, type: 'faq',
      items: mapCommercialItems(form.controls.items.controls, original, (item, position, source) => {
        const { id, question, answer } = item.controls;
        return {
          id: id.value, position,
          question: source && question.pristine ? source.question : mapRichContentInlineEditorControl(question),
          answer: source && answer.pristine ? source.answer : mapRichContentEditorControl(answer, true),
        };
      }),
    };
  }

  throw new TypeError('Unsupported commercial block');
}

export function isCommercialRichTextBlockEditorForm(
  form: CommercialPageBlockEditorForm,
): form is CommercialRichTextBlockEditorForm {
  return form.controls.type.value === 'rich_text';
}

export function isCommercialButtonsBlockEditorForm(
  form: CommercialPageBlockEditorForm,
): form is CommercialButtonsBlockEditorForm {
  return form.controls.type.value === 'buttons';
}

export function isCommercialCardsBlockEditorForm(
  form: CommercialPageBlockEditorForm,
): form is CommercialCardsBlockEditorForm {
  return form.controls.type.value === 'cards';
}

export function isCommercialProductCollectionBlockEditorForm(
  form: CommercialPageBlockEditorForm,
): form is CommercialProductCollectionBlockEditorForm {
  return form.controls.type.value === 'product_collection';
}

export function isCommercialTableBlockEditorForm(
  form: CommercialPageBlockEditorForm,
): form is CommercialTableBlockEditorForm {
  return form.controls.type.value === 'table';
}

export function isCommercialFaqBlockEditorForm(
  form: CommercialPageBlockEditorForm,
): form is CommercialFaqBlockEditorForm {
  return form.controls.type.value === 'faq';
}
