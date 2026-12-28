import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';

import { ReadError } from '../../common/read-error/read-error';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';

@Component({
  selector: 'app-contract-family-read-state',
  imports: [ReadError],
  host: { class: 'd-contents' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (error(); as message) {
      <app-read-error class="mg-card w-100" [message]="message" [label]="i18n.actions().retry" size="small" (retry)="retry.emit()" />
    } @else if (loading()) {
      <p class="m-0 muted-text" role="status">{{ i18n.status().loading }}</p>
    } @else if (noPublication()) {
      <p class="m-0 muted-text" role="status">{{ i18n.familyContext().noPublication }}</p>
    }
  `,
})
export class ContractFamilyReadState {
  readonly error = input.required<string | null>();
  readonly loading = input.required<boolean>();
  readonly noPublication = input.required<boolean>();
  readonly retry = output<void>();
  protected readonly i18n = createAdminContractTemplatesI18n();
}
