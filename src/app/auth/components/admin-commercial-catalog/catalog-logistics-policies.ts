import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, inject, Injector, input, linkedSignal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { switchMap } from 'rxjs';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';

import { STATUS_BADGE_CLASS } from '../../../core/configs/badge-class.config';
import {
  type CatalogLogisticsPoliciesForm, type CatalogLogisticsPolicyForm, createCatalogLogisticsPolicyForm,
} from '../../../core/factories/commercial-catalog/catalog-logistics-policy-form';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { createCommonFormI18n } from '../../../core/translations/common.i18n';
import { CATALOG_MAX_INTEGER, CATALOG_MEALS, type CatalogDocument } from '../../../core/types/commercial-catalog';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { CatalogMealBands } from './catalog-meal-bands';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-logistics-policies',
  imports: [
    ReactiveFormsModule, ButtonModule, InputTextModule, SelectModule, TableModule, ResponsiveTableCell, CatalogMealBands,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-logistics-policies.html',
})
export class CatalogLogisticsPolicies {
  readonly policies = input.required<CatalogLogisticsPoliciesForm>();
  readonly draft = input.required<CatalogDocument>();

  private readonly confirm = inject(UiConfirm);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly events = toSignal(toObservable(this.policies).pipe(switchMap((form) => form.events)));

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly validation = createCommonFormI18n();
  protected readonly meals = CATALOG_MEALS;
  protected readonly badgeClass = STATUS_BADGE_CLASS;
  protected readonly expanded = linkedSignal<CatalogLogisticsPoliciesForm, string | null>({
    source: this.policies, computation: () => null,
  });
  protected readonly expandedRowKeys = computed<Record<string, boolean>>(() => {
    const id = this.expanded();
    return id === null ? {} : { [id]: true };
  });
  protected readonly rows = computed(() => {
    this.events();
    const policies = this.policies();
    const saved = new Set(this.draft().logisticsPolicies.map(({ id }) => id));
    return policies.controls.map((entry) => {
      const id = entry.controls.id.value;
      const purpose = entry.controls.purpose.value;
      return {
        purposeLabel: purpose ? this.i18n.copy().logisticsPurposes[purpose] : this.i18n.values().notProvided,
        id, entry, saved: saved.has(id),
        duplicate: policies.getError('duplicatePolicyName') === id,
        reserved: policies.getError('tariffPurpose') === id,
      };
    }).sort((a, b) => a.entry.controls.position.value - b.entry.controls.position.value || a.id.localeCompare(b.id));
  });
  protected readonly trackRow = (_index: number, row: { id: string }) => row.id;

  revealInvalidPolicy(): void {
    const row = this.rows().find(({ entry, duplicate, reserved }) => entry.invalid || duplicate || reserved);
    if (!row) return;

    this.expanded.set(row.id);
    const { name, purpose, mealDeductions, mealBands } = row.entry.controls;
    if (name.invalid || row.duplicate) return this.focus(row.id, 'name');
    if (purpose.invalid) return this.focus(row.id, 'purpose');
    if (mealDeductions.invalid) {
      const meal = this.meals.find((key) => mealDeductions.controls[key].invalid);
      return this.focus(row.id, meal ?? 'breakfast');
    }
    for (const [index, band] of mealBands.controls.entries()) {
      const { selection, newTariff, maxMinutes } = band.controls;
      if (maxMinutes.invalid || mealBands.getError('invalidBand') === index) return this.focus(row.id, index + '-max');
      if (selection.invalid) return this.focus(row.id, index + '-variant');
      if (newTariff?.invalid) {
        const { name, prices } = newTariff.controls;
        const noteError = prices.at(0).controls.price.hasError('priceNoteLength');
        return this.focus(row.id, index + (name.invalid ? '-name' : noteError ? '-note' : '-amount'));
      }
    }
    if (row.reserved) {
      const index: unknown = this.policies().getError('tariffBandIndex');
      this.focus(row.id, typeof index === 'number' && mealBands.controls[index] ? index + '-variant' : 'add-band');
    }
  }

  protected add(): void {
    const policies = this.policies();
    if (policies.disabled) return;
    const last = policies.controls.reduce((max, entry) => Math.max(max, entry.controls.position.value), -1);
    const entry = createCatalogLogisticsPolicyForm(Math.min(last + 1, CATALOG_MAX_INTEGER));
    policies.push(entry);
    policies.markAsDirty();
    this.expanded.set(entry.controls.id.value);
    this.focus(entry.controls.id.value, 'name');
  }

  protected changePurpose(entry: CatalogLogisticsPolicyForm): void {
    for (const band of entry.controls.mealBands.controls) band.controls.selection.reset();
  }

  protected withdraw(entry: CatalogLogisticsPolicyForm): void {
    const policies = this.policies();
    const index = policies.controls.indexOf(entry);
    const id = entry.controls.id.value;
    if (policies.disabled || index < 0 || entry.controls.archived.value) return;

    const original = this.draft().logisticsPolicies.find((policy) => policy.id === id);
    if (!original) {
      this.collapse(id);
      policies.removeAt(index);
      policies.markAsDirty();
      return;
    }

    const actions = this.i18n.actions();
    this.confirm.modalDecision({
      header: actions.archive,
      message: this.i18n.copy().logisticsPolicies.archiveConfirm.replace('{{name}}', () => original.data.name),
      acceptLabel: actions.archive,
      rejectLabel: actions.cancel,
      acceptSeverity: 'danger',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((accepted) => {
      if (!accepted || this.policies() !== policies || policies.disabled || policies.at(index) !== entry) return;
      this.collapse(id);
      policies.setControl(index, createCatalogLogisticsPolicyForm(original.data.position, {
        id, data: { ...original.data, archived: true },
      }));
      policies.markAsDirty();
    });
  }

  protected collapse(id: string): void {
    if (this.expanded() === id) this.expanded.set(null);
  }

  protected controlId(id: string): string {
    return 'catalog-policy-' + id;
  }

  private focus(id: string, field: string): void {
    afterNextRender(() => this.document.getElementById(this.controlId(id) + '-' + field)?.focus(), { injector: this.injector });
  }
}
