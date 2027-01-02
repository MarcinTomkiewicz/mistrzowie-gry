import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

import type { ContractCatalogSnapshot } from '../../../core/types/contract-catalog-terms';
import type { createContractTermsI18n } from './contract-terms.i18n';

@Component({
  selector: 'app-contract-terms-summary',
  templateUrl: './contract-terms-summary.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex-col-start-stretch gap-md min-w-0' },
})
export class ContractTermsSummary {
  readonly terms = input.required<ContractCatalogSnapshot>();
  readonly people = input.required<ReadonlyMap<string, number>>();
  readonly texts = input.required<ReturnType<typeof createContractTermsI18n>>();
  protected readonly entitlements = computed(
    () =>
      new Map(
        this.terms().includedEntitlements.map((entry) => [
          entry.addonId,
          entry,
        ]),
      ),
  );
}
