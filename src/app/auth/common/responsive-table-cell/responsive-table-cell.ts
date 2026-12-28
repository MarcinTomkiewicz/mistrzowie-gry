import { Component, input, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'td[appResponsiveTableCell]',
  host: { class: 'mg-responsive-table__cell' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (label(); as label) {
      <span class="mg-responsive-table__label small-caps font-bold">{{ label }}</span>
    }
    <div class="mg-responsive-table__value" [class]="valueClass()"><ng-content /></div>
  `,
})
export class ResponsiveTableCell {
  readonly label = input.required<string | null>();
  readonly valueClass = input('');
}
