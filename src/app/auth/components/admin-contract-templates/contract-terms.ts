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
import { SelectModule } from 'primeng/select';

import {
  contractTermsDraft,
  contractTermsOptions,
  contractTermsRequest,
  emptyContractLine,
} from '../../../core/domain/client-contracts/contract-terms-form';
import { contractGroupCapacity } from '../../../core/domain/client-contracts/contract-terms-groups';
import { Platform } from '../../../core/services/platform/platform';
import type { ContractGroup } from '../../../core/types/contract-template-configuration';
import type { LinkedPreparation } from '../../../core/types/contract-terms-form';
import { ReadError } from '../../common/read-error/read-error';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { injectContractTermsResolution } from './contract-terms-resolution';
import { ContractTermsDescription } from './contract-terms-description';
import { ContractTermsLine } from './contract-terms-line';
import { ContractTermsSummary } from './contract-terms-summary';
import { createContractTermsI18n } from './contract-terms.i18n';

@Component({
  selector: 'app-contract-terms',
  imports: [
    FormField,
    ButtonModule,
    InputTextModule,
    SelectModule,
    ContractTermsDescription,
    ContractTermsLine,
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
    applyEach(path.includedPlacements, (placement) => {
      required(placement.groupId, {
        when: () => this.source().groups.length > 0,
      });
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

  protected readonly groups = computed(() =>
    contractGroupCapacity(this.source().groups, this.draft()),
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
    if (this.resolution.confirm()) this.fields().markAsDirty();
  }
}
