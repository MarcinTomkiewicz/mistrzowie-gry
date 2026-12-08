import { FormArray, FormControl, FormGroup } from '@angular/forms';

import { CONFIGURATION_LIMITS } from '../configs/client-contracts.config';
import { isContractConfiguration } from '../domain/client-contracts/contract-template-validation';
import type { ContractLayout, ContractPageNumber, ContractTemplateConfiguration } from '../types/contract-template-configuration';

type Frame = ContractLayout['pages'][number];
export type ContractPaginationForm = ReturnType<typeof createContractPaginationForm>;

const number = (value: number | null) => new FormControl(value);
const control = <T>(value: T) => new FormControl(value, { nonNullable: true });

export function createContractPaginationForm(configuration: ContractTemplateConfiguration) {
  const { layout, pages } = configuration;
  const form = new FormGroup({
    enabled: control(layout !== undefined),
    maxOutputPages: number(layout?.maxOutputPages ?? CONFIGURATION_LIMITS.outputPages),
    pages: new FormArray(pages.map((_, index) => createFrame(layout?.pages[index]))),
  });
  form.addValidators(() => isContractConfiguration(withContractLayout(configuration, readContractPaginationForm(form)))
    ? null : { contractConfiguration: true });
  form.updateValueAndValidity({ emitEvent: false });
  return form;
}

export function withContractLayout(configuration: ContractTemplateConfiguration, layout: ContractLayout | undefined) {
  const { layout: previous, ...base } = configuration;
  return layout === undefined ? base : { ...base, layout };
}

function createFrame(frame?: Frame) {
  const repeat = frame?.repeat;
  return new FormGroup({
    repeated: control(repeat != null),
    groupId: new FormControl<string | null>(repeat?.groupId ?? null),
    capacity: number(repeat?.capacity ?? 1),
    pageNumber: createPageNumber(frame?.pageNumber ?? null),
  });
}

function createPageNumber(value: ContractPageNumber | null) {
  return new FormGroup({
    enabled: control(value !== null),
    x: number(value?.x ?? 0),
    y: number(value?.y ?? 0),
    width: number(value?.width ?? 48),
    height: number(value?.height ?? 16),
    sizePt: number(value?.font.sizePt ?? 10),
    minSizePt: number(value?.font.minSizePt ?? 8),
    color: control(value?.color ?? '#000000'),
    align: control<ContractPageNumber['align']>(value?.align ?? 'center'),
  });
}

export function readContractPaginationForm(form: ContractPaginationForm): ContractLayout | undefined {
  const { enabled, maxOutputPages, pages } = form.getRawValue();
  if (!enabled) return undefined;
  const required = (value: number | null): number => value ?? NaN;
  return {
    maxOutputPages: required(maxOutputPages),
    pages: pages.map(({ repeated, groupId, capacity, pageNumber }) => ({
      repeat: repeated ? { groupId: groupId ?? '', capacity: required(capacity) } : null,
      pageNumber: pageNumber.enabled ? {
        x: required(pageNumber.x), y: required(pageNumber.y),
        width: required(pageNumber.width), height: required(pageNumber.height),
        font: { family: 'regular', sizePt: required(pageNumber.sizePt), minSizePt: required(pageNumber.minSizePt) },
        color: pageNumber.color, align: pageNumber.align,
      } : null,
    })),
  };
}
