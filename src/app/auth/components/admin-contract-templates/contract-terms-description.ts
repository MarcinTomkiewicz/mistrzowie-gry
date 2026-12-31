import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';
import { SelectModule } from 'primeng/select';

import { RichContent } from '../../../common/rich-content/rich-content';
import type { CatalogDescription } from '../../../core/types/commercial-catalog';
import { createContractTermsI18n } from './contract-terms.i18n';

@Component({
  selector: 'app-contract-terms-description',
  imports: [FormField, SelectModule, RichContent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contract-terms-description.html',
  host: { '[hidden]': '!active().length' },
})
export class ContractTermsDescription {
  readonly field = input.required<FieldTree<string | null>>();
  readonly id = input.required<string>();
  readonly descriptions = input.required<CatalogDescription[]>();
  protected readonly i18n = createContractTermsI18n();
  protected readonly active = computed(() =>
    this.descriptions().filter((d) => !d.archived),
  );
  protected readonly description = computed(() =>
    this.active().find((d) => d.id === this.field()().value()),
  );
}
