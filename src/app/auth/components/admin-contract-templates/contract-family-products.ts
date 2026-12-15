import { Component, input } from '@angular/core';

@Component({
  selector: 'app-contract-family-products',
  host: { class: 'd-contents' },
  template: `
    @if (products().length) {
      <ul class="m-0">
        @for (product of products(); track $index) { <li>{{ product }}</li> }
      </ul>
    } @else {
      {{ emptyLabel() }}
    }
  `,
})
export class ContractFamilyProducts {
  readonly products = input.required<readonly string[]>();
  readonly emptyLabel = input.required<string>();
}
