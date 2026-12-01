import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { IftaLabelModule } from 'primeng/iftalabel';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { catchError, finalize, map, of, startWith, Subject, switchMap, tap } from 'rxjs';

import { isContractLabel } from '../../../core/domain/client-contracts/contract-template-validation';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import { CONTRACT_PARTY_KINDS, type ContractPartyKind } from '../../../core/types/contract-agreement';
import { formatDateLabel } from '../../../core/utils/date';
import { edgeAccessErrorKey } from '../../../core/utils/edge-function-error-mapping';
import { ReadError } from '../../common/read-error/read-error';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractPreparationFacade } from './contract-preparation-facade';

@Component({
  selector: 'app-contract-agreement-actions',
  imports: [ButtonModule, DialogModule, IftaLabelModule, InputTextModule, ReactiveFormsModule, ReadError, SelectModule],
  templateUrl: './contract-agreement-actions.html',
})
export class ContractAgreementActions {
  private readonly facade = inject(ContractPreparationFacade);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly loadOptions = new Subject<void>();

  readonly allowSave = input.required<boolean>();

  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly agreement = this.facade.agreement;
  protected readonly dialog = signal<'save' | 'download' | null>(null);
  protected readonly downloading = signal(false);
  protected readonly form = new FormGroup({
    counterpartyId: new FormControl<string | null>(null, Validators.required),
    kind: new FormControl<ContractPartyKind | null>(null, Validators.required),
    label: new FormControl('', {
      nonNullable: true,
      validators: (control) => isContractLabel(control.value.trim()) ? null : { invalidLabel: true },
    }),
    email: new FormControl('', { nonNullable: true, validators: Validators.email }),
    staffingRealizationId: new FormControl<string | null>(null),
  });
  protected readonly choices = toSignal(this.loadOptions.pipe(switchMap(() => this.facade.readAgreementOptions().pipe(
    tap(({ counterparties }) => {
      const control = this.form.controls.counterpartyId;
      const id = control.value;
      if (id && id !== 'new' && !counterparties.some((party) => party.counterparty_id === id)) control.reset();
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

  constructor() {
    effect(() => {
      const { status } = this.agreement();
      if (status === 'saved' || status === 'unknown') this.dialog.update((mode) => mode === 'save' ? null : mode);
    });
    const { counterpartyId, kind, label, email } = this.form.controls;
    counterpartyId.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      const options = this.choices();
      const selected = options.status === 'ready' ? options.counterparties.find((party) => party.counterparty_id === id) : undefined;
      if (selected) {
        this.form.patchValue({ kind: selected.party_kind, label: selected.party_label, email: selected.party_email ?? '' });
      } else {
        if (kind.value !== null) label.reset();
        kind.reset();
        email.reset();
      }
    });
  }

  protected openSave(): void {
    this.dialog.set('save');
    this.retryOptions();
  }

  protected retryOptions(): void {
    this.loadOptions.next();
  }

  protected staffingSelectionUnavailable(): boolean {
    const id = this.form.controls.staffingRealizationId.value;
    return id !== null && !this.realizations().some(({ value }) => value === id);
  }

  protected submitSave(): void {
    const { counterpartyId, kind, label, email, staffingRealizationId } = this.form.getRawValue();
    if (this.choices().status !== 'ready' || this.form.invalid || !kind || !counterpartyId ||
      this.staffingSelectionUnavailable()) return;
    this.facade.saveAgreement({
      party_kind: kind,
      party_label: label.trim(),
      party_email: email.trim() || null,
      counterparty_id: counterpartyId === 'new' ? null : counterpartyId,
      staffing_realization_id: staffingRealizationId,
    });
  }

  protected openDownload(): void {
    const { status } = this.agreement();
    if (status === 'saved' || status === 'unknown') {
      this.submitDownload();
    } else {
      this.dialog.set('download');
    }
  }

  protected submitDownload(): void {
    const label = this.form.controls.label;
    const { status } = this.agreement();
    if (this.downloading() || (status !== 'saved' && status !== 'unknown' && label.invalid)) return;
    this.downloading.set(true);
    this.facade.download(label.value.trim()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.downloading.set(false)),
    ).subscribe({
      next: (filename) => {
        this.dialog.set(null);
        this.toast.success({ summary: this.i18n.agreement().downloadStarted, detail: filename });
      },
      error: (error: unknown) => {
        const accessError = edgeAccessErrorKey(error);
        this.toast.danger({ summary: accessError ? this.i18n.errors()[accessError] : this.i18n.agreement().downloadFailed });
      },
    });
  }

  protected confirmSaveOutcomeChecked(): void {
    const copy = this.i18n.agreement();
    this.confirm.modalDecision({
      header: copy.checkSaveOutcome,
      message: copy.confirmSaveOutcome,
      acceptLabel: copy.saveOutcomeChecked,
      rejectLabel: this.i18n.actions().cancel,
      acceptSeverity: 'success',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((accepted) => {
      if (accepted) this.facade.acknowledgeUnknownSave();
    });
  }
}
