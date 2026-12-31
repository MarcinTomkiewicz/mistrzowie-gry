import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';

import { RichContent } from '../../../common/rich-content/rich-content';
import {
  emptyContractLine,
  requiresAgreement,
} from '../../../core/domain/client-contracts/contract-terms-form';
import { matchesPromotionPeriod } from '../../../core/domain/commercial-catalog/catalog-agreement';
import {
  CATALOG_PROMOTION_KINDS,
  CATALOG_PROMOTION_SCOPES,
} from '../../../core/types/catalog-agreement';
import { CATALOG_AGREEMENT_PERIODS } from '../../../core/types/catalog-pricing';
import type {
  ContractLineDraft,
  ContractPriceOption,
} from '../../../core/types/contract-terms-form';
import { CatalogContextPrices } from '../admin-commercial-catalog/catalog-context-prices';
import { createContractTermsI18n } from './contract-terms.i18n';

@Component({
  selector: 'app-contract-terms-line',
  imports: [
    FormField,
    ButtonModule,
    InputTextModule,
    SelectModule,
    TooltipModule,
    CatalogContextPrices,
    RichContent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contract-terms-line.html',
  host: { class: 'flex-col-start-stretch gap-md min-w-0' },
})
export class ContractTermsLine {
  readonly row = input.required<FieldTree<ContractLineDraft>>();
  readonly choices = input.required<ContractPriceOption[]>();
  protected readonly i18n = createContractTermsI18n();
  protected readonly id = computed(
    () => 'terms-' + (this.row().rowId().value() ?? 'base'),
  );
  protected readonly wrap = {
    label: { class: 'text-wrap-anywhere' },
    optionLabel: { class: 'text-wrap-anywhere' },
  };
  protected readonly options = computed(() =>
    this.choices().map((option) => ({
      label: this.i18n.optionLabel(option),
      value: option.key,
      note: option.price?.note,
    })),
  );
  protected readonly selected = computed(() => {
    const key = this.row().choice().value();
    return this.choices().find((option) => option.key === key);
  });
  protected readonly descriptions = computed(
    () =>
      this.selected()?.item.data.descriptions.filter((d) => !d.archived) ?? [],
  );
  protected readonly description = computed(() =>
    this.descriptions().find(
      (d) => d.id === this.row().descriptionId().value(),
    ),
  );
  protected readonly quote = requiresAgreement;
  protected readonly periods = computed(() =>
    CATALOG_AGREEMENT_PERIODS.map((value) => ({
      value,
      label: this.i18n.agreementPeriods()[value],
    })),
  );
  protected readonly kinds = computed(() =>
    CATALOG_PROMOTION_KINDS.map((value) => ({
      value,
      label:
        value === 'amount'
          ? this.i18n.labels().amount
          : this.i18n.price().editor.types.percentage,
    })),
  );
  protected readonly scopes = computed(() => {
    const period =
      this.selected()?.period ?? this.row().billingPeriod().value();
    return CATALOG_PROMOTION_SCOPES.map((value) => ({
      value,
      label:
        value === 'once'
          ? this.i18n.values().oneTime
          : this.i18n.terms()[value],
      disabled: period !== null && !matchesPromotionPeriod(value, period),
    }));
  });

  protected changeVariant(): void {
    const row = this.row()();
    if (row.disabled()) return;
    const current = row.value();
    // Keep Signal Forms' array identity when clearing the variant-dependent fields.
    row.reset({ ...current, ...emptyContractLine(current) });
    row.markAsDirty();
  }
}
