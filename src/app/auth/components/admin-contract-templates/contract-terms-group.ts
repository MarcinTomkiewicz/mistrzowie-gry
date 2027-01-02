import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';
import { SelectModule } from 'primeng/select';

import type { ContractGroup } from '../../../core/types/contract-template-configuration';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { createContractTermsI18n } from './contract-terms.i18n';

@Component({
  selector: 'app-contract-terms-group',
  imports: [FormField, SelectModule],
  templateUrl: './contract-terms-group.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[hidden]': '!groups().length' },
})
export class ContractTermsGroup {
  readonly id = input.required<string>();
  readonly field = input.required<FieldTree<string | null>>();
  readonly groups = input.required<ContractGroup[]>();
  protected readonly admin = createAdminContractTemplatesI18n();
  protected readonly i18n = createContractTermsI18n();
}
