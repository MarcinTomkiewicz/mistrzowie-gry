import { Component, computed, effect, inject, input, output, untracked, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { map } from 'rxjs';

import { CommercialPagePreviews } from '../../../../core/facades/commercial-pages/commercial-page-previews';
import { UiToast } from '../../../../core/services/ui-toast/ui-toast';
import { createCommercialPageI18n } from '../../../../core/translations/commercial-pages.i18n';
import type {
  CommercialPageApproval, CommercialPagePublicationReceipt, CommercialPageRevisionRequest,
} from '../../../../core/types/commercial-page-admin';
import { isValidIsoDate, parseIsoDate, toIsoDate } from '../../../../core/utils/date';
import { setControlEnabled } from '../../../../core/utils/form-controls';
import { validDateValidator } from '../../../../core/validators/form-value.validator';
import { createAdminCommercialPagesI18n } from '../admin-commercial-pages.i18n';
import { CommercialPagePreviewContent } from '../commercial-page-preview-content';

@Component({
  selector: 'app-commercial-page-publication',
  imports: [ReactiveFormsModule, ButtonModule, CheckboxModule, DatePickerModule, DialogModule, CommercialPagePreviewContent],
  providers: [CommercialPagePreviews],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-page-publication.html',
})
export class CommercialPagePublication {
  private readonly toast = inject(UiToast);

  readonly pageId = input.required<string>();
  readonly locale = input.required<string>();
  readonly draftRevision = input.required<number>();
  readonly effectiveFrom = input.required<string | null>();
  readonly closed = output<void>();
  readonly published = output<CommercialPagePublicationReceipt>();

  protected readonly i18n = createAdminCommercialPagesI18n();
  protected readonly commercialI18n = createCommercialPageI18n();
  protected readonly preview = inject(CommercialPagePreviews);
  protected readonly date = new FormControl<Date | null>(null, [
    Validators.required,
    validDateValidator(),
  ]);
  protected readonly form = new FormGroup({
    effectiveFrom: this.date,
    confirmed: new FormControl(false, { nonNullable: true, validators: Validators.requiredTrue }),
  });
  private readonly request = computed<CommercialPageRevisionRequest>(() => ({
    pageId: this.pageId(), locale: this.locale(), draftRevision: this.draftRevision(),
  }));
  protected readonly busy = this.preview.loading;
  protected readonly onPublished = (receipt: CommercialPagePublicationReceipt) => this.published.emit(receipt);

  protected readonly approval = toSignal(this.form.controls.confirmed.valueChanges.pipe(
    map((confirmed): CommercialPageApproval | null => {
      const plan = this.preview.plan();
      const date = this.date.value;
      if (!confirmed || !plan || !date || this.date.invalid) return null;
      const effectiveFrom = toIsoDate(date);
      return isValidIsoDate(effectiveFrom) ? { ...plan, effectiveFrom } : null;
    }),
  ));

  constructor() {
    effect(() => setControlEnabled(this.form, !this.busy()));
    this.date.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.form.controls.confirmed.reset());
    effect(() => {
      const request = this.request();
      const effectiveFrom = this.effectiveFrom();
      untracked(() => {
        this.preview.clear();
        this.form.reset({ effectiveFrom: parseIsoDate(effectiveFrom) });
        this.preview.prepare(request, false);
      });
    });
  }

  protected refresh(): void {
    if (this.busy() || this.preview.receipt()) return;
    this.form.controls.confirmed.reset();
    this.preview.prepare(this.request(), true);
  }

  protected publishPage(): void {
    const approval = this.approval();
    if (this.busy() || !approval || !this.form.valid || !this.date.value ||
      approval.effectiveFrom !== toIsoDate(this.date.value)) return;

    this.form.controls.confirmed.reset();
    this.preview.publish(approval, () => {
      const toast = this.i18n.publicationToast();
      this.toast.success({ summary: toast.publishSuccessSummary, detail: toast.publishSuccessDetail });
    }, this.onPublished);
  }

  protected close(): void {
    if (this.busy()) return;
    const document = this.preview.receipt();
    if (document) this.published.emit({ document, detail: null });
    else this.closed.emit();
  }
}
