import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  type OnChanges,
  output,
  type Signal,
  type SimpleChanges,
} from '@angular/core';
import {
  applyEach,
  disabled,
  form,
  FormField,
  required,
  validate,
} from '@angular/forms/signals';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';

import {
  contractTermsDraft,
  contractTermsRequest,
  emptyContractLine,
} from '../../../core/domain/client-contracts/contract-terms-form';
import { contractGroupCapacity } from '../../../core/domain/client-contracts/contract-terms-groups';
import { contractTermsOptions } from '../../../core/domain/client-contracts/contract-terms-options';
import { isAgreementCount } from '../../../core/domain/commercial-catalog/catalog-agreement';
import { Platform } from '../../../core/services/platform/platform';
import type { ContractGroup } from '../../../core/types/contract-template-configuration';
import type { LinkedPreparation } from '../../../core/types/contract-terms-form';
import { normalizeText } from '../../../core/utils/normalize-text';
import { ReadError } from '../../common/read-error/read-error';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { injectContractTermsResolution } from './contract-terms-resolution';
import { ContractTermsDescription } from './contract-terms-description';
import { ContractTermsGroup } from './contract-terms-group';
import { ContractTermsLine } from './contract-terms-line';
import { ContractTermsLogistics } from './contract-terms-logistics';
import { ContractTermsSummary } from './contract-terms-summary';
import { createContractTermsI18n } from './contract-terms.i18n';

@Component({
  selector: 'app-contract-terms',
  imports: [
    FormField,
    ButtonModule,
    InputTextModule,
    ContractTermsDescription,
    ContractTermsGroup,
    ContractTermsLine,
    ContractTermsLogistics,
    ContractTermsSummary,
    ReadError,
  ],
  templateUrl: './contract-terms.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContractTerms implements OnChanges {
  readonly source = input.required<LinkedPreparation>();
  readonly current = input.required<Signal<boolean>>();
  readonly reloadRequested = output<void>();
  private readonly facade = inject(ContractPreparationFacade);
  private readonly platform = inject(Platform);
  protected readonly i18n = createContractTermsI18n();
  protected readonly admin = createAdminContractTemplatesI18n();
  protected readonly options = computed(() =>
    contractTermsOptions(this.source()),
  );
  protected readonly copyReady = computed(() => {
    const { terms, sources, copy, commercial, values, hasMealLabels } =
      this.i18n;
    if (!terms().heading || !sources().quantity || !copy().priceVariant)
      return false;
    const { logistics, policies } = this.options();
    if (!logistics.length && !policies.length) return true;
    const { addonAvailability } = commercial();
    const requiredLabels = [
      copy().logistics,
      ...this.source().context.logistics.map(
        ({ data }) => addonAvailability?.[data.addonPolicy.availability],
      ),
    ];
    if (policies.length) {
      if (!hasMealLabels('client_charge')) return false;
      requiredLabels.push(values().yes, values().no);
    }
    return requiredLabels.every((value) => normalizeText(value) !== null);
  });
  protected readonly locked = computed(
    () =>
      this.facade.contextLocked() ||
      !this.current()() ||
      this.facade.template() !== this.source(),
  );
  private readonly draft = linkedSignal(() =>
    contractTermsDraft(this.source(), () =>
      this.platform.isBrowser ? crypto.randomUUID() : null,
    ),
  );
  private readonly request = computed(() =>
    this.locked()
      ? null
      : contractTermsRequest(this.source(), this.options(), this.draft()),
  );
  protected readonly fields = form(this.draft, (path) => {
    // A pending selection is inert. Disabling it would hide dirty fields from the discard guard.
    disabled(path, this.facade.contextLocked);
    const when = () => this.source().groups.length > 0;
    applyEach(path.includedPlacements, (row) =>
      required(row.groupId, { when }),
    );
    applyEach(path.logisticsLines, (row) => required(row.groupId, { when }));
    applyEach(path.mealDays, (row) => {
      required(row.groupId, { when });
      required(row.serviceDate);
      validate(row.travelMinutes, ({ value }) =>
        isAgreementCount(value()) ? null : { kind: 'travelMinutes' },
      );
    });
    required(path.logisticsPolicyId, {
      when: ({ valueOf }) => valueOf(path.mealDays).length > 0,
    });
    validate(path, () => (this.request() ? null : { kind: 'invalidTerms' }));
  });
  protected readonly resolution = injectContractTermsResolution(
    computed(() => (this.fields().valid() ? this.request() : null)),
  );
  readonly confirmed = computed(() => {
    const result = this.resolution.state();
    return result.status === 'confirmed' ? result : null;
  });
  readonly dirty = computed(() => this.fields().dirty());

  ngOnChanges(changes: SimpleChanges<ContractTerms>): void {
    if (changes.source && !changes.source.firstChange) this.fields().reset();
  }

  protected readonly people = computed(() => {
    const numbers = new Map<string, number>();
    for (const { personKey } of this.draft().mealDays) {
      if (!numbers.has(personKey)) numbers.set(personKey, numbers.size + 1);
    }
    return numbers;
  });

  protected readonly groups = computed(() =>
    contractGroupCapacity(this.source().groups, this.draft()),
  );

  protected readonly full = computed(
    () =>
      this.groups().length > 0 && this.groups().every((entry) => entry.full),
  );

  protected add(group: ContractGroup): void {
    if (
      this.locked() ||
      !this.platform.isBrowser ||
      !this.groups().some((entry) => entry.group === group && !entry.full)
    )
      return;
    const line = emptyContractLine({
      groupId: group.id,
      rowId: crypto.randomUUID(),
    });
    const rows = this.fields.lines();
    rows.value.update((lines) => [...lines, line]);
    rows.markAsDirty();
  }

  protected remove(id: string): void {
    if (this.locked()) return;
    const rows = this.fields.lines();
    rows.value.update((lines) => lines.filter((line) => line.rowId !== id));
    rows.markAsDirty();
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.fields().invalid()) this.fields().markAsTouched();
    else this.resolution.resolve();
  }

  protected confirm(): void {
    if (this.copyReady() && this.resolution.confirm())
      this.fields().markAsDirty();
  }
}
