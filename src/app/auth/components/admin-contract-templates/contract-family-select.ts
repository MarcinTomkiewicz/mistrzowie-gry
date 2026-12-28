import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { type FormControl, ReactiveFormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';

import type { ContractFamily } from '../../../core/types/contract-template';

@Component({
  selector: 'app-contract-family-select',
  imports: [ReactiveFormsModule, SelectModule],
  host: {
    class: 'flex-col-start-stretch gap-xs min-w-0',
    '[class.w-px-250]': 'compact()',
    '[class.w-100-sm]': 'compact()',
  },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <label [id]="inputId() + '-label'" [for]="inputId()">{{ label() }}</label>
    <p-select class="w-100" size="small" [inputId]="inputId()" [ariaLabelledBy]="inputId() + '-label'"
      [formControl]="control()" [options]="options()" optionLabel="label" dataKey="family_id"
      [placeholder]="placeholder()" appendTo="body" />
    @if (stale()) {
      <small class="error-text" role="alert">{{ staleMessage() }}</small>
    } @else if (control().touched && control().invalid) {
      <small class="error-text">{{ requiredMessage() }}</small>
    }
  `,
})
export class ContractFamilySelect {
  readonly inputId = input.required<string>();
  readonly label = input.required<string>();
  readonly placeholder = input.required<string>();
  readonly staleMessage = input.required<string>();
  readonly requiredMessage = input.required<string>();
  readonly control = input.required<FormControl<ContractFamily | null>>();
  readonly options = input.required<ContractFamily[]>();
  readonly stale = input.required<boolean>();
  readonly compact = input(false);
}
