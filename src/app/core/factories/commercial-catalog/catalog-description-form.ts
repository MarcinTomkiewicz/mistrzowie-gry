import { FormArray, FormControl, FormGroup } from '@angular/forms';

import { duplicateCatalogDefinitionIndex, isCatalogDescriptionContent } from '../../domain/commercial-catalog/catalog-descriptions';
import { hasDuplicateActiveCatalogNames, isCatalogName } from '../../domain/commercial-catalog/catalog-names';
import { CATALOG_MAX_DICTIONARY_NAME, type CatalogDescription } from '../../types/commercial-catalog';
import { createUuidFormControl } from '../form-control.factory';
import { createRichContentEditorControl, mapRichContentEditorControl } from '../rich-content-editor-form.factory';
import { catalogControl } from './catalog-form-fields';

export function createCatalogDescriptionForm(entry?: CatalogDescription) {
  return new FormGroup({
    id: createUuidFormControl(entry?.id),
    definitionId: new FormControl<string | null>(entry?.definitionId ?? null),
    name: new FormControl(entry?.name ?? '', {
      nonNullable: true,
      validators: [({ value }) => typeof value === 'string' && isCatalogName(value.trim(), CATALOG_MAX_DICTIONARY_NAME)
        ? null : { catalogDescriptionName: true }],
    }),
    content: createRichContentEditorControl(entry ? entry.content : {
      sections: [{ blocks: [{ type: 'paragraph', content: [] }] }],
    }, false),
    archived: catalogControl(entry?.archived ?? false),
  });
}

export type CatalogDescriptionForm = ReturnType<typeof createCatalogDescriptionForm>;

export function createCatalogDescriptionsForm(entries: readonly CatalogDescription[]) {
  const form = new FormArray(entries.map((entry) => createCatalogDescriptionForm(entry)));
  form.addValidators(() => {
    const rows = form.controls.map(({ controls: { name, archived, definitionId } }) => ({
      name: name.value, archived: archived.value, definitionId: definitionId.value,
    }));
    const duplicate = duplicateCatalogDefinitionIndex(rows);
    if (duplicate !== -1) return { duplicateCatalogDefinition: duplicate };
    return hasDuplicateActiveCatalogNames(rows) ? { duplicateCatalogDescriptionNames: true } : null;
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export function mapCatalogDescriptionsForm(
  form: FormArray<CatalogDescriptionForm>,
  previous: readonly CatalogDescription[],
): CatalogDescription[] {
  const previousById = new Map(previous.map((entry) => [entry.id, entry]));
  return form.controls.map(({ controls: { id, definitionId, name, content, archived } }) => {
    const entry = previousById.get(id.value);
    if (entry?.archived) return entry;
    // A draft description may be empty, but its content is always a RichContent object.
    const mappedContent = content.pristine && entry ? entry.content : mapRichContentEditorControl(content, true);
    if (!isCatalogDescriptionContent(mappedContent)) throw new Error('Invalid catalog description content');

    return {
      id: id.value,
      definitionId: definitionId.value,
      name: name.value.trim(),
      content: mappedContent,
      archived: archived.value,
    };
  });
}
