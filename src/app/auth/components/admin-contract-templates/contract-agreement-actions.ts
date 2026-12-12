import { Component, computed, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, PristineChangeEvent, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { IftaLabelModule } from 'primeng/iftalabel';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { catchError, filter, finalize, map, of, startWith, Subject, switchMap, tap } from 'rxjs';

import { agreementDateField, isContractEmail } from '../../../core/domain/client-contracts/contract-agreement-validation';
import { isContractLabel } from '../../../core/domain/client-contracts/contract-template-validation';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import { CONTRACT_PARTY_KINDS, CONTRACT_SERIES, type ContractPartyKind, type ContractSeries } from '../../../core/types/contract-agreement';
import { formatDateLabel, isValidIsoDate, parseIsoDate, toIsoDate } from '../../../core/utils/date';
import { edgeAccessErrorKey } from '../../../core/utils/edge-function-error-mapping';
import { ReadError } from '../../common/read-error/read-error';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractPreparationFacade } from './contract-preparation-facade';

@Component({
  selector: 'app-contract-agreement-actions',
  imports: [ButtonModule, DatePickerModule, DialogModule, IftaLabelModule, InputTextModule, ReactiveFormsModule, ReadError, SelectModule],
  templateUrl: './contract-agreement-actions.html',
  host: { class: 'd-contents' },
})
export class ContractAgreementActions {
  readonly reloadRequested = output<void>();
  protected readonly facade = inject(ContractPreparationFacade);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly loadOptions = new Subject<void>();

  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly save = this.facade.save;
  protected readonly dialog = signal(false);
  protected readonly series = [...CONTRACT_SERIES];
  protected readonly boundDate = computed(() => {
    const preview = this.facade.generation();
    if (preview.status !== 'filled' || !preview.snapshot.revision.configuration) return null;
    const field = agreementDateField(preview.snapshot.revision.configuration.fields);
    if (!field) return null;
    const value = preview.render[field.id];
    return isValidIsoDate(value)
      ? { date: parseIsoDate(value), label: this.i18n.fieldLabel(field.label) + ' - ' + formatDateLabel(value) }
      : { date: null, label: null };
  });
  protected readonly downloading = signal(false);
  protected readonly form = new FormGroup({
    series: new FormControl<ContractSeries | null>(null, Validators.required),
    date: new FormControl<Date | null>(null, {
      validators: [Validators.required, (control) => {
        const edit = this.facade.edit();
        const date: unknown = control.value;
        if (!(date instanceof Date)) return null;
        const iso = toIsoDate(date);
        return isValidIsoDate(iso) && (!edit || iso.slice(0, 4) === edit.contract_date.slice(0, 4)) ? null : { year: true };
      }],
    }),
    counterpartyId: new FormControl<string | null>(null, Validators.required),
    kind: new FormControl<ContractPartyKind | null>(null, Validators.required),
    label: new FormControl('', {
      nonNullable: true,
      validators: (control) => typeof control.value === 'string' && isContractLabel(control.value.trim())
        ? null : { invalidLabel: true },
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.email, (control) => !control.value || isContractEmail(control.value) ? null : { email: true }],
    }),
    staffingRealizationId: new FormControl<string | null>(null),
  });
  protected readonly choices = toSignal(this.loadOptions.pipe(switchMap(() => this.facade.readAgreementOptions().pipe(
    tap(({ counterparties }) => {
      const { counterpartyId, kind } = this.form.controls;
      const id = counterpartyId.value;
      if (!id || id === 'new') return;
      const selected = counterparties.find((party) => party.counterparty_id === id);
      if (selected) kind.setValue(selected.party_kind);
      else counterpartyId.setValue(null, { emitEvent: false });
    }),
    map(({ counterparties, realizations }) => ({ status: 'ready', counterparties, realizations }) as const),
    catchError((error: unknown) => of({ status: 'failed', accessError: edgeAccessErrorKey(error) } as const)),
    startWith({ status: 'loading' } as const),
  )), startWith({ status: 'idle' } as const)), { requireSync: true });
  protected readonly kinds = computed(() => CONTRACT_PARTY_KINDS.map((value) => ({ value, label: this.i18n.agreement().kinds[value] })));
  protected readonly counterparties = computed(() => {
    const data = this.choices();
    return [
      { value: 'new', label: this.i18n.agreement().newCounterparty },
      ...(data.status === 'ready' ? data.counterparties.map((party) => ({
        value: party.counterparty_id,
        label: [party.party_label, party.party_email, party.counterparty_id].filter(Boolean).join(' - '),
      })) : []),
    ];
  });
  protected readonly realizations = computed(() => {
    const data = this.choices();
    if (data.status !== 'ready') return [];
    return [
      { value: null, label: this.i18n.agreement().noStaffing },
      ...data.realizations.map(({ id, name, city, startDate }) => ({
        value: id,
        label: [name, city, startDate && formatDateLabel(startDate)].filter(Boolean).join(' - '),
      })),
    ];
  });

  readonly dirty = toSignal(this.form.events.pipe(
    filter((event) => event instanceof PristineChangeEvent),
    map((event) => !event.pristine),
  ), { initialValue: this.form.dirty });

  constructor() {
    const edit = this.facade.edit();
    if (edit) {
      this.form.patchValue({
        date: parseIsoDate(edit.contract_date), series: edit.series, counterpartyId: edit.counterparty_id,
        kind: edit.party_kind, label: edit.party_label, email: edit.party_email ?? '',
        staffingRealizationId: edit.staffing_realization_id,
      });
    }
    const { counterpartyId, kind, label, email } = this.form.controls;
    counterpartyId.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      const options = this.choices();
      const selected = options.status === 'ready' ? options.counterparties.find((party) => party.counterparty_id === id) : undefined;
      if (selected) {
        kind.setValue(selected.party_kind);
        label.reset(selected.party_label);
        email.reset(selected.party_email ?? '');
      } else if (id === 'new') {
        kind.reset();
        if (label.pristine) label.reset();
        if (email.pristine) email.reset();
      }
    });
  }

  protected openSave(): void {
    if (!this.facade.previewAccepted() || this.save.blocksExit()) return;
    const state = this.save.state();
    if (state.status === 'failed' && state.recovery === 'correct') this.save.reset();
    if (this.save.state().status !== 'idle') return;
    const bound = this.boundDate();
    if (bound) this.form.controls.date.setValue(bound.date);
    if (!this.facade.edit()) this.retryOptions();
    this.dialog.set(true);
  }

  protected retryOptions(): void {
    this.loadOptions.next();
  }

  protected staffingSelectionUnavailable(): boolean {
    const id = this.form.controls.staffingRealizationId.value;
    return id !== null && !this.realizations().some(({ value }) => value === id);
  }

  protected submitSave(): void {
    const edit = this.facade.edit();
    const { series, date, counterpartyId, kind, label, email, staffingRealizationId } = this.form.getRawValue();
    if (this.form.invalid || !series || !date || !kind || !counterpartyId ||
      (!edit && (this.choices().status !== 'ready' || this.staffingSelectionUnavailable()))) return;
    this.dialog.set(false);
    this.facade.saveAgreement({
      contract_date: toIsoDate(date),
      party_kind: edit?.party_kind ?? kind,
      party_label: label.trim(),
      party_email: email.trim() || null,
      counterparty_id: edit ? edit.counterparty_id : counterpartyId === 'new' ? null : counterpartyId,
      session_reservation_id: edit?.session_reservation_id ?? null,
      customer_entitlement_id: edit?.customer_entitlement_id ?? null,
      staffing_realization_id: edit ? edit.staffing_realization_id : staffingRealizationId,
    }, series);
  }

  protected download(): void {
    const state = this.save.state();
    if (this.downloading() || state.status !== 'saved') return;
    this.downloading.set(true);
    this.save.download(state).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.downloading.set(false)),
    ).subscribe({
      next: () => this.toast.success({ summary: this.i18n.agreement().downloadStarted, detail: state.receipt.download_filename }),
      error: (error: unknown) => {
        const accessError = edgeAccessErrorKey(error);
        this.toast.danger({ summary: accessError ? this.i18n.errors()[accessError] : this.i18n.archive().downloadFailed });
      },
    });
  }

  protected confirmCancellation(): void {
    const copy = this.i18n.agreement();
    this.confirm.modalDecision({
      header: copy.cancelNumber, message: copy.cancelWarning, acceptLabel: copy.cancelNumber,
      rejectLabel: this.i18n.actions().cancel, acceptSeverity: 'danger',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((accepted) => {
      if (accepted) void this.save.cancel();
    });
  }
}
