import { afterRenderEffect, Component, input, linkedSignal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { DatePicker } from 'primeng/datepicker';

import type { ContractValueControls } from '../../../core/factories/contract-values-form.factory';
import { setControlValue } from '../../../core/utils/form-controls';
import { normalizeTimeInput } from '../../../core/utils/time-format';

@Component({
  selector: 'app-contract-time-input',
  imports: [DatePicker, ReactiveFormsModule],
  templateUrl: './contract-time-input.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'w-100 min-w-0' },
})
export class ContractTimeInput {
  readonly inputId = input.required<string>();
  readonly control = input.required<ContractValueControls[string]>();
  readonly invalid = input.required<boolean>();
  readonly required = input(false);
  readonly errorId = input<string>();
  private readonly picker = viewChild.required(DatePicker);
  protected readonly typing = linkedSignal({ source: this.control, computation: () => false });

  constructor() {
    afterRenderEffect(() => {
      if (this.typing()) return;
      // PrimeNG parses strings through a local Date, even when reattaching a control.
      const element = this.picker().inputfieldViewChild()?.nativeElement;
      const text = this.control().value ?? '';
      if (element instanceof HTMLInputElement && typeof text === 'string' && element.value !== text) {
        element.value = text;
      }
    });
  }

  protected openPicker(event: Event): void {
    const picker = this.picker();
    if (this.control().disabled || !picker.focus() || picker.overlayVisible()) return;
    event.preventDefault();
    event.stopPropagation();
    picker.toggle();
  }

  normalizeActive(): void {
    const picker = this.picker();
    if (picker.focus()) this.normalize(picker.inputfieldViewChild()?.nativeElement);
  }

  protected normalize(element: EventTarget | null): void {
    if (!this.typing()) return;
    this.typing.set(false);
    const control = this.control();
    if (control.disabled || !(element instanceof HTMLInputElement)) return;
    const value = normalizeTimeInput(element.value) || null;
    if (control.value !== value || element.value !== (value ?? '')) setControlValue(control, value);
  }
}
