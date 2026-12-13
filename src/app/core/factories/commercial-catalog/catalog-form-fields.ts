import { FormControl, type ValidatorFn } from '@angular/forms';

import { isCatalogName } from '../../domain/commercial-catalog/catalog-names';
import { CATALOG_MAX_DICTIONARY_NAME, CATALOG_MAX_INTEGER, CATALOG_MAX_TEXT } from '../../types/commercial-catalog';
import { normalizeText } from '../../utils/normalize-text';
import { requiredTrimmedValidator } from '../../validators/required-trimmed.validator';

const catalogTextLength: ValidatorFn = ({ value }) => {
  const text = normalizeText(value);
  return text !== null && [...text].length > CATALOG_MAX_TEXT ? { maxlength: true } : null;
};

export function catalogTextControl(value: string | null, required = false): FormControl<string> {
  return new FormControl(value ?? '', {
    nonNullable: true,
    validators: required ? [requiredTrimmedValidator(), catalogTextLength] : [catalogTextLength],
  });
}

export function catalogDescriptionNameControl(name = ''): FormControl<string> {
  return new FormControl(name, {
    nonNullable: true,
    validators: [({ value }) => typeof value === 'string' && isCatalogName(value.trim(), CATALOG_MAX_DICTIONARY_NAME)
      ? null : { catalogDescriptionName: true }],
  });
}

export function catalogNumberControl(value: number | null): FormControl<number | null> {
  return new FormControl(value, {
    validators: [({ value }) => value === null ||
      (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= CATALOG_MAX_INTEGER)
      ? null : { catalogInteger: true }],
  });
}

export function catalogControl<T>(value: T): FormControl<T> {
  return new FormControl(value, { nonNullable: true });
}

export function requireCatalogValue<T>(value: T | null): T {
  if (value === null) throw new TypeError('A valid catalog form requires a value.');
  return value;
}

export function catalogRangeIsValid(min: number | null, max: number | null): boolean {
  return min === null || max === null || min <= max;
}
