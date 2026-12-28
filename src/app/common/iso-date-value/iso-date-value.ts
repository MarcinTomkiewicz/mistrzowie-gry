import { Directive, inject } from '@angular/core';
import { type ControlValueAccessor, NgControl } from '@angular/forms';
import { DatePicker } from 'primeng/datepicker';

import { isValidDate, parseIsoDate, toIsoDate, toIsoDates } from '../../core/utils/date';

@Directive({ selector: 'p-datepicker[appIsoDateValue]' })
export class IsoDateValue implements ControlValueAccessor {
  private readonly picker = inject(DatePicker, { self: true });
  private touched: () => void = () => undefined;

  constructor() {
    inject(NgControl, { self: true }).valueAccessor = this;
  }

  writeValue(value: string | readonly string[] | null): void {
    this.picker.writeValue(typeof value === 'string' || value === null
      ? parseIsoDate(value)
      : [...value].sort().map(parseIsoDate).filter(isValidDate));
  }

  registerOnChange(change: (value: string | string[]) => void): void {
    this.picker.registerOnChange((value: unknown) => {
      if (this.picker.selectionMode() === 'multiple') {
        const dates = value === null ? [] : value;
        if (!Array.isArray(dates) || !dates.every(isValidDate)) throw new Error('Invalid date selection.');
        const selection = [...new Set(toIsoDates(dates))].sort();
        change(selection);
        this.writeValue(selection);
      } else {
        if (value !== null && !isValidDate(value)) throw new Error('Invalid date selection.');
        change(value === null ? '' : toIsoDate(value));
      }
      this.touched();
    });
  }

  registerOnTouched(touched: () => void): void {
    this.touched = touched;
    this.picker.registerOnTouched(touched);
  }

  setDisabledState(disabled: boolean): void {
    this.picker.setDisabledState(disabled);
  }
}
