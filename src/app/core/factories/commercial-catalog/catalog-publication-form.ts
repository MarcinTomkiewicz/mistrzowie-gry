import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';

import type { CatalogPublicationPage } from '../../types/catalog-publication';
import type { CommercialPageAdminListItem } from '../../types/commercial-page-admin';
import { isValidDate, isValidIsoDate, parseIsoDate, toIsoDate } from '../../utils/date';
import { setControlEnabled } from '../../utils/form-controls';
import { catalogControl, requireCatalogValue } from './catalog-form-fields';

function createPageRow(page: CommercialPageAdminListItem, selected: boolean, date: Date | null, missing: boolean) {
  const effectiveFrom = new FormControl<Date | null>({ value: date, disabled: !selected }, {
    validators: [Validators.required, ({ value }) =>
      isValidDate(value) && isValidIsoDate(toIsoDate(value)) ? null : { invalidDate: true }],
  });
  const row = new FormGroup({
    page: catalogControl(page), selected: catalogControl(selected), effectiveFrom,
  });
  if (missing) {
    row.addValidators(() => ({ missingPage: true }));
    row.updateValueAndValidity({ emitEvent: false });
  }
  return row;
}

type PageRow = ReturnType<typeof createPageRow>;

function syncPublicationDate(row: PageRow): void {
  setControlEnabled(row.controls.effectiveFrom, row.controls.selected.value);
}

export function createCatalogPublicationForm() {
  const pages = new FormArray<PageRow>([]);
  const form = new FormGroup({ pages });
  pages.addValidators(() => {
    const ids = pages.controls.map(({ controls }) => controls.page.value.documentId);
    return new Set(ids).size === ids.length ? null : { duplicateDocument: true };
  });

  function refresh(items: CommercialPageAdminListItem[]): void {
    const previous = new Map(pages.getRawValue().map((row) => [row.page.documentId, row]));
    const rows = items.map((item) => {
      const row = previous.get(item.documentId);
      previous.delete(item.documentId);
      return createPageRow(item, row?.selected ?? false, row ? row.effectiveFrom : parseIsoDate(item.effectiveFrom), false);
    });
    // An explicitly selected page that disappeared must be deselected by the administrator.
    for (const { page, selected, effectiveFrom } of previous.values()) {
      if (selected) rows.push(createPageRow(page, true, effectiveFrom, true));
    }
    pages.clear({ emitEvent: false });
    pages.push(rows);
  }

  function selectionChanged(row: PageRow): void {
    if (row.hasError('missingPage') && !row.controls.selected.value) {
      pages.removeAt(pages.controls.indexOf(row));
      return;
    }
    syncPublicationDate(row);
  }

  function selection(): CatalogPublicationPage[] {
    return pages.getRawValue().filter(({ selected }) => selected).map(({ page, effectiveFrom }) => ({
      documentId: page.documentId, draftRevision: page.draftRevision, effectiveFrom: toIsoDate(requireCatalogValue(effectiveFrom)),
    })).sort((a, b) => a.documentId.localeCompare(b.documentId));
  }

  function setBusy(busy: boolean): void {
    setControlEnabled(form, !busy);
    if (!busy) pages.controls.forEach(syncPublicationDate);
  }

  return { form, pages, refresh, selectionChanged, selection, setBusy };
}
