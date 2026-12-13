import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';

import { catalogDescriptionRequirementKey, hasValidCatalogDescriptionScope } from '../../domain/commercial-catalog/catalog-descriptions';
import { findDuplicateActiveCatalogNameIndex } from '../../domain/commercial-catalog/catalog-names';
import type {
  CatalogDescriptionDefinition, CatalogDescriptionRequirement, CatalogDescriptionTarget,
} from '../../types/commercial-catalog';
import { setControlEnabled } from '../../utils/form-controls';
import { createUuidFormControl } from '../form-control.factory';
import { catalogControl, catalogDescriptionNameControl, requireCatalogValue } from './catalog-form-fields';

export function createCatalogDescriptionRequirementForm(
  kind: CatalogDescriptionRequirement['kind'], targets: CatalogDescriptionTarget[] = [], required: boolean | null = null,
) {
  return new FormGroup({
    kind: catalogControl(kind),
    targets: new FormControl(targets, { nonNullable: true, validators: Validators.required }),
    required: new FormControl<boolean | null>(required, Validators.required),
  });
}

export type CatalogDescriptionRequirementForm = ReturnType<typeof createCatalogDescriptionRequirementForm>;

export function catalogDescriptionScopes(requirements: FormArray<CatalogDescriptionRequirementForm>) {
  const keys = new Set<string>();
  let duplicate = -1;
  for (const [index, row] of requirements.controls.entries()) {
    const kind = row.controls.kind.value;
    for (const target of row.controls.targets.value) {
      const key = catalogDescriptionRequirementKey(kind, target);
      if (duplicate === -1 && keys.has(key)) duplicate = index;
      keys.add(key);
    }
  }
  return { count: keys.size, duplicate };
}

function createRequirementsForm(entries: readonly CatalogDescriptionRequirement[]) {
  // The contract carries ordered scopes, without row grouping or checkbox state.
  const form = new FormArray(entries.map(({ kind, required, ...target }) =>
    createCatalogDescriptionRequirementForm(kind, [target], required)));
  form.addValidators(() => {
    const { duplicate } = catalogDescriptionScopes(form);
    return duplicate === -1 ? null : { duplicateRequirement: duplicate };
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export function createCatalogDescriptionDefinitionForm(position: number, entry?: CatalogDescriptionDefinition) {
  const form = new FormGroup({
    id: createUuidFormControl(entry?.id),
    position: catalogControl(position),
    archived: catalogControl(entry?.data.archived ?? false),
    name: catalogDescriptionNameControl(entry?.data.name),
    requirements: createRequirementsForm(entry?.data.requirements ?? []),
  });
  syncCatalogDescriptionDefinitionForm(form);
  return form;
}

export type CatalogDescriptionDefinitionForm = ReturnType<typeof createCatalogDescriptionDefinitionForm>;

export function syncCatalogDescriptionDefinitionForm(form: CatalogDescriptionDefinitionForm): void {
  const { archived, name, requirements } = form.controls;
  setControlEnabled(name, !archived.value);
  setControlEnabled(requirements, !archived.value);
}

export function createCatalogDescriptionDefinitionsForm(entries: readonly CatalogDescriptionDefinition[]) {
  const form = new FormArray(entries.map((entry) => createCatalogDescriptionDefinitionForm(entry.data.position, entry)));
  form.addValidators(() => {
    const duplicate = findDuplicateActiveCatalogNameIndex(form.controls.map(({ controls: { name, archived } }) =>
      ({ name: name.value, archived: archived.value })));
    return duplicate === -1 ? null : { duplicateDefinitionName: duplicate };
  });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export type CatalogDescriptionDefinitionsForm = ReturnType<typeof createCatalogDescriptionDefinitionsForm>;

export function mapCatalogDescriptionDefinitionsForm(form: CatalogDescriptionDefinitionsForm): CatalogDescriptionDefinition[] {
  return form.getRawValue().map(({ id, name, position, archived, requirements }) => ({
    id,
    data: {
      name: name.trim(), position, archived,
      requirements: requirements.flatMap(({ kind, targets, required }) => {
        const decision = requireCatalogValue(required);
        return targets.map((target) => {
          const entry = { kind, ...target, required: decision };
          if (!hasValidCatalogDescriptionScope(entry)) throw new TypeError('Invalid catalog description scope.');
          return entry;
        });
      }),
    },
  }));
}

export function hasCatalogDescriptionDefinitionChanges(
  form: CatalogDescriptionDefinitionsForm, saved: readonly CatalogDescriptionDefinition[],
): boolean {
  if (form.length !== saved.length) return true;

  const byId = new Map(saved.map(({ id, data }) => [id, data]));
  return mapCatalogDescriptionDefinitionsForm(form).some(({ id, data }) => {
    const original = byId.get(id);
    return !original || data.name !== original.name.trim() || data.position !== original.position ||
      data.archived !== original.archived || data.requirements.length !== original.requirements.length ||
      data.requirements.some(({ kind, scope, targetId, required }, index) => {
        const previous = original.requirements[index];
        return kind !== previous.kind || scope !== previous.scope || targetId !== previous.targetId ||
          required !== previous.required;
      });
  });
}
