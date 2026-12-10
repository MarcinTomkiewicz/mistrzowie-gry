import { FormArray, FormControl, FormGroup } from '@angular/forms';

import {
  hasDuplicateActiveSettlementPartyNames, isCatalogSettlementPartyName,
} from '../../domain/commercial-catalog/catalog-settlement-parties';
import type { CatalogSettlementParty } from '../../types/commercial-catalog';
import { createUuidFormControl } from '../form-control.factory';
import { catalogControl } from './catalog-form-fields';

export function createCatalogSettlementPartyForm(position: number, entry?: CatalogSettlementParty) {
  return new FormGroup({
    id: createUuidFormControl(entry?.id),
    data: new FormGroup({
      name: new FormControl(entry?.data.name ?? '', {
        nonNullable: true,
        validators: [({ value }) => typeof value === 'string' && isCatalogSettlementPartyName(value.trim())
          ? null : { settlementPartyName: true }],
      }),
      position: catalogControl(position),
      archived: catalogControl(entry?.data.archived ?? false),
    }),
  });
}

export type CatalogSettlementPartyForm = ReturnType<typeof createCatalogSettlementPartyForm>;

export function createCatalogSettlementPartiesForm(entries: readonly CatalogSettlementParty[]) {
  const form = new FormArray(entries.map((entry) => createCatalogSettlementPartyForm(entry.data.position, entry)));
  form.addValidators(() => hasDuplicateActiveSettlementPartyNames(form.getRawValue())
    ? { duplicateSettlementPartyNames: true } : null);
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export function mapCatalogSettlementPartiesForm(form: FormArray<CatalogSettlementPartyForm>): CatalogSettlementParty[] {
  return form.getRawValue().map(({ id, data }) => ({ id, data: { ...data, name: data.name.trim() } }));
}
