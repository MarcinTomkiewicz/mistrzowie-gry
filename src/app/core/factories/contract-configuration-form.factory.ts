import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
} from '@angular/forms';

import {
  equalJson,
  isContractConfiguration,
} from '../domain/client-contracts/contract-template-validation';
import type {
  ContractConfigurationForm,
  ContractFieldForm,
  ContractGroupForm,
  ContractPlacementForm,
} from '../types/contract-configuration-form';
import type {
  ContractArea,
  ContractFont,
  ContractGroup,
  ContractPage,
  ContractPlacement,
  ContractTemplateConfiguration,
} from '../types/contract-template-configuration';
import {
  createContractFieldForm,
  mapContractFieldForm,
  patchContractFieldForm,
} from './contract-field-form.factory';

export type { ContractGroupForm, ContractPlacementForm };

const patchOptions = { emitEvent: false, onlySelf: true } as const;
const defaultFont: ContractFont = {
  family: 'regular',
  sizePt: 11,
  minSizePt: 8,
};

export function createContractConfigurationForm() {
  const form = new FormGroup({
    contractNumberFieldId: control<string | null>(null),
    pages: control<ContractPage[]>([]),
    layout: control<ContractTemplateConfiguration['layout']>(undefined),
    catalogBindings:
      control<ContractTemplateConfiguration['catalogBindings']>(undefined),
    groupsPresent: control(false),
    groups: new FormArray<ReturnType<typeof createGroupForm>>([]),
    fields: new FormArray<ContractFieldForm>([]),
    placements: new FormArray<ReturnType<typeof createPlacementForm>>([]),
  });
  form.addValidators(() =>
    isContractConfiguration(mapContractConfigurationForm(form))
      ? null
      : { contractConfiguration: true },
  );
  form.updateValueAndValidity(patchOptions);
  return form;
}

export function resetContractConfigurationForm(
  form: ContractConfigurationForm,
  draft: ContractTemplateConfiguration,
): void {
  const { fields, groups, placements } = form.controls;
  fields.clear({ emitEvent: false });
  groups.clear({ emitEvent: false });
  placements.clear({ emitEvent: false });
  patchContractConfigurationForm(form, draft);
  form.markAsPristine({ emitEvent: false });
  form.markAsUntouched({ emitEvent: false });
}

export function patchContractConfigurationForm(
  form: ContractConfigurationForm,
  draft: ContractTemplateConfiguration,
  retainedPlacements?: readonly number[],
): void {
  const { fields, groups, placements } = form.controls;
  patchControl(
    form.controls.contractNumberFieldId,
    draft.contractNumberFieldId ?? null,
  );
  patchControl(form.controls.pages, draft.pages);
  patchControl(form.controls.layout, draft.layout);
  patchControl(form.controls.catalogBindings, draft.catalogBindings);
  patchControl(form.controls.groupsPresent, draft.groups !== undefined);

  const fieldsById = new Map(
    fields.controls.map((field) => [field.controls.id.value, field]),
  );
  const sources = new Map(
    draft.catalogBindings?.map(({ fieldId, source }) => [fieldId, source]),
  );
  replaceControls(
    fields,
    draft.fields.map((field) => {
      const existing = fieldsById.get(field.id);
      const source = sources.get(field.id) ?? null;
      if (!existing) return createContractFieldForm(field, source);
      patchContractFieldForm(existing, field, source);
      return existing;
    }),
  );
  const groupsById = new Map(
    groups.controls.map((group) => [group.controls.id.value, group]),
  );
  replaceControls(
    groups,
    (draft.groups ?? []).map((group) => {
      const existing = groupsById.get(group.id);
      if (!existing) return createGroupForm(group);
      if (!equalJson(existing.getRawValue(), group))
        existing.setValue(group, patchOptions);
      return existing;
    }),
  );
  replaceControls(
    placements,
    draft.placements.map((placement, index) => {
      const existing =
        placements.controls[retainedPlacements?.[index] ?? index];
      if (!existing) return createPlacementForm(placement);
      patchPlacementForm(existing, placement);
      return existing;
    }),
  );
  form.updateValueAndValidity(patchOptions);
}

export function mapContractConfigurationForm(
  form: ContractConfigurationForm,
): ContractTemplateConfiguration {
  const {
    pages,
    layout,
    catalogBindings,
    groupsPresent,
    groups,
    fields,
    placements,
    contractNumberFieldId,
  } = form.controls;
  return {
    ...(contractNumberFieldId.value
      ? { contractNumberFieldId: contractNumberFieldId.value }
      : {}),
    pages: pages.value,
    fields: fields.controls.map(mapContractFieldForm),
    placements: placements.controls.map(mapContractPlacementForm),
    ...(catalogBindings.value !== undefined
      ? { catalogBindings: catalogBindings.value }
      : {}),
    ...(groupsPresent.value
      ? { groups: groups.controls.map(mapContractGroupForm) }
      : {}),
    ...(layout.value !== undefined ? { layout: layout.value } : {}),
  };
}

export function mapContractPlacementForm(
  form: ContractPlacementForm,
): ContractPlacement {
  const value = form.getRawValue();
  const base = {
    ...value.area,
    fieldId: value.fieldId,
    page: value.page,
    ...(value.groupId !== undefined && value.rowIndex !== null
      ? { row: { groupId: value.groupId, index: value.rowIndex } }
      : {}),
    ...(value.conditionField !== null && value.conditionValue !== null
      ? {
          visibleWhen: {
            fieldId: value.conditionField,
            equals: value.conditionValue,
          },
        }
      : {}),
  };
  return value.kind === 'text'
    ? {
        ...base,
        kind: 'text',
        multiline: value.multiline,
        font: {
          family: 'regular',
          sizePt: value.fontSize ?? 0,
          minSizePt: value.minFontSize ?? 0,
        },
      }
    : { ...base, kind: 'checkbox', optionValue: value.option };
}

function createGroupForm(group: ContractGroup) {
  return new FormGroup({
    id: control(group.id),
    label: control(group.label),
    minRows: control<number | null>(group.minRows),
    maxRows: control<number | null>(group.maxRows),
  });
}

export function mapContractGroupForm(form: ContractGroupForm): ContractGroup {
  const { id, label, minRows, maxRows } = form.getRawValue();
  return { id, label, minRows: minRows ?? -1, maxRows: maxRows ?? -1 };
}

function createPlacementForm(placement: ContractPlacement) {
  const value = placementFormValue(placement);
  return new FormGroup({
    fieldId: control(value.fieldId),
    page: control(value.page),
    area: control<ContractArea>(value.area),
    kind: control(value.kind),
    groupId: control(value.groupId),
    rowIndex: control(value.rowIndex),
    conditionField: control(value.conditionField),
    conditionValue: control(value.conditionValue),
    multiline: control(value.multiline),
    fontSize: control<number | null>(value.fontSize),
    minFontSize: control<number | null>(value.minFontSize),
    option: control(value.option),
  });
}

function patchPlacementForm(
  form: ContractPlacementForm,
  placement: ContractPlacement,
): void {
  const value = placementFormValue(placement);
  for (const key of Object.keys(value) as (keyof typeof value)[]) {
    if (!equalJson(form.controls[key].value, value[key])) {
      form.patchValue({ [key]: value[key] }, patchOptions);
    }
  }
}

function placementFormValue({
  fieldId,
  page,
  x,
  y,
  width,
  height,
  row,
  visibleWhen,
  ...presentation
}: ContractPlacement) {
  const font = presentation.kind === 'text' ? presentation.font : defaultFont;
  return {
    fieldId,
    page,
    area: { x, y, width, height },
    kind: presentation.kind,
    groupId: row?.groupId,
    rowIndex: row?.index ?? null,
    conditionField: visibleWhen?.fieldId ?? null,
    conditionValue: visibleWhen?.equals ?? null,
    multiline: presentation.kind === 'text' && presentation.multiline,
    fontSize: font.sizePt,
    minFontSize: font.minSizePt,
    option: presentation.kind === 'checkbox' ? presentation.optionValue : null,
  };
}

function replaceControls<T extends AbstractControl>(
  form: FormArray<T>,
  next: T[],
): void {
  if (
    form.length !== next.length ||
    next.some((control, index) => form.at(index) !== control)
  ) {
    form.clear({ emitEvent: false });
    form.push(next, { emitEvent: false });
  } else {
    form.updateValueAndValidity(patchOptions);
  }
}

function control<T>(value: T): FormControl<T> {
  return new FormControl({ value, disabled: false }, { nonNullable: true });
}

function patchControl<T>(control: FormControl<T>, value: T): void {
  if (!equalJson(control.value, value)) control.setValue(value, patchOptions);
}
