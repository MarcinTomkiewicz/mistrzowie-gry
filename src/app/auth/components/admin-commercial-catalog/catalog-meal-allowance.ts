import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, input, type OnChanges, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { map, merge, of, Subject, switchMap, tap } from 'rxjs';

import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import { createCatalogMealAllowanceForm } from '../../../core/factories/commercial-catalog/catalog-logistics-policy-form';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import { createCommonFormI18n } from '../../../core/translations/common.i18n';
import {
  CATALOG_MEALS, type CatalogIssue, type CatalogMealCalculation, type CatalogMealRequest, type CatalogState,
} from '../../../core/types/commercial-catalog';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-meal-allowance',
  imports: [ReactiveFormsModule, ButtonModule, CheckboxModule, InputTextModule, SelectModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-meal-allowance.html',
})
export class CatalogMealAllowance implements OnChanges {
  readonly snapshot = input.required<CatalogState>();

  private readonly document = inject(DOCUMENT);
  private readonly facade = inject(CommercialCatalogFacade);
  private readonly toast = inject(UiToast);
  private readonly requests = new Subject<CatalogMealRequest>();
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly validation = createCommonFormI18n();
  protected readonly form = createCatalogMealAllowanceForm();
  protected readonly fields = this.form.controls;
  protected readonly meals = CATALOG_MEALS.map((key) => ({ key, control: this.fields[`${key}Provided`] }));
  protected readonly saving = this.facade.saving;
  protected readonly result = toSignal(merge(this.requests, this.form.valueChanges.pipe(map(() => null))).pipe(
    switchMap((request) => request ? this.facade.calculateMealAllowance(request) : of(null)),
    tap((read) => {
      if (read?.status === 'error') this.toast.danger({ summary: this.errorMessage(read.issue) });
    }),
  ));
  private readonly state = toSignal(this.fields.state.valueChanges, { initialValue: this.fields.state.value });
  private readonly purpose = toSignal(this.fields.purpose.valueChanges, { initialValue: this.fields.purpose.value });
  protected readonly saved = computed(() => {
    const state = this.state();
    return state ? this.snapshot()[state] : undefined;
  });
  protected readonly policies = computed(() => {
    const document = this.saved();
    const purpose = this.purpose();
    if (!document || !purpose) return [];
    return document.logisticsPolicies.filter(({ data }) => !data.archived && data.purpose === purpose)
      .sort((a, b) => a.data.position - b.data.position || a.id.localeCompare(b.id))
      .map(({ id, data }) => ({ label: data.name, value: id }));
  });
  protected readonly selectors = computed(() => {
    const copy = this.i18n.copy();
    return [
      { key: 'state', label: this.i18n.labels().version, control: this.fields.state, options: catalogOptions(copy.versions) },
      { key: 'purpose', label: copy.logisticsPolicies.purpose, control: this.fields.purpose, options: this.i18n.purposes() },
      { key: 'policy', label: copy.mealAllowance.policy, control: this.fields.policyId, options: this.policies() },
    ];
  });

  constructor() {
    merge(this.fields.state.valueChanges, this.fields.purpose.valueChanges).pipe(takeUntilDestroyed())
      .subscribe(() => this.fields.policyId.reset());
  }

  ngOnChanges(): void {
    this.fields.policyId.reset();
  }

  protected calculate(): void {
    if (this.saving() || this.result()?.status === 'loading') return;
    this.form.markAllAsTouched();
    const { state, purpose, policyId, travelMinutes, ...provided } = this.form.getRawValue();
    if (this.form.invalid || !state || !purpose || !policyId || travelMinutes === null) {
      const first = this.selectors().find(({ control }) => control.invalid);
      this.document.getElementById(first ? 'meal-allowance-' + first.key : 'meal-travel')?.focus();
      return;
    }
    this.requests.next({ state, purpose, policyId, facts: { travelMinutes, ...provided } });
  }

  protected errorMessage(issue: CatalogIssue): string {
    const copy = this.i18n.copy();
    return issue.kind === 'unavailable' ? copy.mealAllowance.unavailable : copy.errors[issue.kind];
  }

  protected variantLabel({ band, selectedVariant }: CatalogMealCalculation): string {
    const item = this.saved()?.items.find(({ id }) => id === band.itemId);
    if (!item?.data.prices.some(({ id }) => id === band.priceVariantId)) return this.i18n.copy().missingVariant;
    const label = selectedVariant.label ?? this.i18n.variantLabel(item.data.prices, band.priceVariantId);
    return item.data.name + ' - ' + label;
  }
}
