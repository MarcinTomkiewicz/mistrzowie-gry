import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { emptyContractLine } from '../../../core/domain/client-contracts/contract-terms-form';
import {
  type contractTermsOptions,
  mealDescriptions,
  validDescription,
} from '../../../core/domain/client-contracts/contract-terms-options';
import { Platform } from '../../../core/services/platform/platform';
import type {
  ContractTermsDraft,
  LinkedPreparation,
} from '../../../core/types/contract-terms-form';
import { ContractTermsDescription } from './contract-terms-description';
import { ContractTermsGroup } from './contract-terms-group';
import { ContractTermsLine } from './contract-terms-line';
import type { createContractTermsI18n } from './contract-terms.i18n';

@Component({
  selector: 'app-contract-terms-logistics',
  imports: [
    ButtonModule,
    FormField,
    InputTextModule,
    SelectModule,
    ContractTermsDescription,
    ContractTermsGroup,
    ContractTermsLine,
  ],
  templateUrl: './contract-terms-logistics.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex-col-start-stretch gap-md min-w-0' },
})
export class ContractTermsLogistics {
  readonly fields = input.required<FieldTree<ContractTermsDraft>>();
  readonly source = input.required<LinkedPreparation>();
  readonly options = input.required<ReturnType<typeof contractTermsOptions>>();
  readonly locked = input.required<boolean>();
  readonly full = input.required<boolean>();
  readonly people = input.required<ReadonlyMap<string, number>>();
  private readonly platform = inject(Platform);
  readonly texts = input.required<ReturnType<typeof createContractTermsI18n>>();
  protected readonly answers = computed(() => [
    { label: this.texts().values().yes, value: true },
    { label: this.texts().values().no, value: false },
  ]);
  protected readonly days = computed(() => {
    const { mealDays, logisticsPolicyId } = this.fields()().value();
    const seen = new Set<string>();
    return mealDays.map((day) => {
      const key = day.personKey + '/' + day.serviceDate;
      const duplicate = !!day.serviceDate && seen.has(key);
      seen.add(key);
      const descriptions = mealDescriptions(
        this.source().context,
        logisticsPolicyId,
        day.travelMinutes,
      );
      return {
        duplicate,
        descriptions,
        stale: !validDescription(descriptions, day.descriptionId),
      };
    });
  });

  private rowId(): string | null {
    return this.source().groups.length ? crypto.randomUUID() : null;
  }

  protected addLine(): void {
    if (
      this.locked() ||
      this.full() ||
      !this.platform.isBrowser ||
      !this.options().logistics.length
    )
      return;
    const rows = this.fields().logisticsLines();
    const line = emptyContractLine({ groupId: null, rowId: this.rowId() });
    rows.value.update((lines) => [...lines, line]);
    rows.markAsDirty();
  }

  protected addDay(personKey?: string): void {
    if (
      this.locked() ||
      this.full() ||
      !this.platform.isBrowser ||
      !this.options().policies.length
    )
      return;
    const days = this.fields().mealDays();
    days.value.update((current) => [
      ...current,
      {
        personKey: personKey ?? crypto.randomUUID(),
        serviceDate: '',
        travelMinutes: null,
        breakfastProvided: null,
        lunchProvided: null,
        dinnerProvided: null,
        groupId: null,
        rowId: this.rowId(),
        descriptionId: null,
      },
    ]);
    days.markAsDirty();
  }

  protected removeLine(index: number): void {
    if (this.locked()) return;
    const rows = this.fields().logisticsLines();
    rows.value.update((lines) => lines.filter((_, i) => i !== index));
    rows.markAsDirty();
  }

  protected removeDay(index: number): void {
    if (this.locked()) return;
    const days = this.fields().mealDays();
    days.value.update((current) => current.filter((_, i) => i !== index));
    if (!days.value().length) this.fields().logisticsPolicyId().reset(null);
    days.markAsDirty();
  }
}
