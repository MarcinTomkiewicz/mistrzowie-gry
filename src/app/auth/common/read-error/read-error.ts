import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-read-error',
  imports: [ButtonModule],
  host: { class: 'flex-col-start-stretch gap-sm', role: 'alert' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <p class="m-0 error-text">{{ message() }}</p>
    <p-button type="button" severity="secondary" [size]="size()" [icon]="icon()" [label]="label()"
      (onClick)="retry.emit()" />
  `,
})
export class ReadError {
  readonly message = input.required<string>();
  readonly label = input.required<string>();
  readonly icon = input('pi pi-cycle');
  readonly size = input<'small'>();
  readonly retry = output<void>();
}
