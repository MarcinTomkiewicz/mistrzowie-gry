import { FormArray, FormControl, FormGroup } from '@angular/forms';

import { isContractSectionTitle, matchesContractSectionOrder } from '../domain/client-contracts/contract-form-sections';
import type { ContractFormSection } from '../types/contract-form-sections';
import type { ContractField } from '../types/contract-template-configuration';

export function createContractSectionForm({ startFieldId, title }: ContractFormSection) {
  return new FormGroup({
    startFieldId: new FormControl(startFieldId, { nonNullable: true }),
    title: new FormControl(title, {
      nonNullable: true,
      validators: (control) => isContractSectionTitle(control.value) ? null : { title: true },
    }),
  });
}

export function createContractFormSectionsForm() {
  const sections = new FormArray<ReturnType<typeof createContractSectionForm>>([]);
  return new FormGroup({ sections });
}

export function setContractSectionFields(
  form: ReturnType<typeof createContractFormSectionsForm>, fields: readonly ContractField[],
): void {
  form.setValidators(() => matchesContractSectionOrder(form.controls.sections.getRawValue(), fields) ? null : { order: true });
  form.updateValueAndValidity({ emitEvent: false });
}

export function resetContractFormSections(
  form: ReturnType<typeof createContractFormSectionsForm>, sections: readonly ContractFormSection[],
): void {
  const rows = form.controls.sections;
  rows.clear({ emitEvent: false });
  rows.push(sections.map(createContractSectionForm), { emitEvent: false });
  form.markAsPristine();
  form.markAsUntouched();
  form.updateValueAndValidity();
}
