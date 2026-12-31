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
import { disabled, form, FormField, validate } from '@angular/forms/signals';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';

import {
  contractTermsDraft,
  contractTermsOptions,
  contractTermsRequest,
  emptyContractLine,
} from '../../../core/domain/client-contracts/contract-terms-form';
import { Platform } from '../../../core/services/platform/platform';
import type { ContractGroup } from '../../../core/types/contract-template-configuration';
import type { LinkedPreparation } from '../../../core/types/contract-terms-form';
import { ReadError } from '../../common/read-error/read-error';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { injectContractTermsResolution } from './contract-terms-resolution';
import { ContractTermsLine } from './contract-terms-line';
import { createContractTermsI18n } from './contract-terms.i18n';

@Component({
  selector: 'app-contract-terms',
  imports: [
    FormField,
    ButtonModule,
    InputTextModule,
    ContractTermsLine,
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
    contractTermsDraft(this.source().context),
  );
  private readonly request = computed(() =>
    this.locked()
      ? null
      : contractTermsRequest(this.source(), this.options(), this.draft()),
  );
  protected readonly fields = form(this.draft, (path) => {
    // A pending selection is inert. Disabling it would hide dirty fields from the discard guard.
    disabled(path, this.facade.contextLocked);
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
    this.source().groups.map((group) => ({
      group,
      full:
        this.draft().lines.filter((row) => row.groupId === group.id).length >=
        group.maxRows,
    })),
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
