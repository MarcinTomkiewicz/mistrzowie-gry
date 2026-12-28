import { Component, computed, DestroyRef, inject, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import { createCatalogPublicationForm } from '../../../core/factories/commercial-catalog/catalog-publication-form';
import { Navigation } from '../../../core/services/navigation/navigation';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { CatalogPublicationError, CatalogPublicationResult } from '../../../core/types/catalog-publication';
import { formatDateLabel, formatTimestampLabel } from '../../../core/utils/date';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { CatalogImpact } from './catalog-impact';
import { CatalogImpactIssues } from './catalog-impact-issues';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-publication',
  imports: [
    ReactiveFormsModule, ButtonModule, CheckboxModule, DatePickerModule, DialogModule, TableModule,
    LoadingOverlay, ResponsiveTableCell, CatalogImpact, CatalogImpactIssues,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-publication.html',
})
export class CatalogPublication {
  private readonly facade = inject(CommercialCatalogFacade);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly navigation = inject(Navigation);
  private readonly model = createCatalogPublicationForm();
  private readonly events = toSignal(this.model.form.events);

  readonly closed = output<void>();
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly form = this.model.form;
  protected readonly selectionChanged = this.model.selectionChanged;
  protected readonly plan = this.facade.publicationPlan;
  protected readonly loading = signal(false);
  protected readonly busy = computed(() => this.loading() || this.facade.saving());
  protected readonly issue = signal<CatalogPublicationError | null>(null);
  protected readonly result = signal<CatalogPublicationResult | null>(null);
  protected readonly catalog = this.facade.current;
  protected readonly rows = computed(() => {
    this.events();
    return this.model.pages.controls.map((row) => {
      const page = row.controls.page.value;
      return {
        row, page, documentId: page.documentId,
        updated: formatTimestampLabel(page.draftUpdatedAt, page.locale),
        published: formatTimestampLabel(page.publishedAt, page.locale),
        effectiveFrom: page.effectiveFrom && formatDateLabel(page.effectiveFrom, page.locale),
      };
    });
  });
  protected readonly trackRow = (_index: number, row: { documentId: string }) => row.documentId;
  protected readonly noChanges = computed(() => !this.facade.draftChanged() &&
    !this.rows().some(({ row }) => row.controls.selected.value));
  protected readonly canPreview = computed(() => !!this.catalog() && !this.busy() && !this.issue() &&
    !this.result() && !this.plan() && !this.noChanges());

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.facade.invalidatePublication());
    this.destroyRef.onDestroy(() => this.facade.invalidatePublication());
    this.refresh();
  }

  protected refresh(): void {
    if (this.busy() || this.result()) return;
    this.issue.set(null);
    this.loading.set(true);
    this.model.setBusy(true);
    this.facade.publicationPages().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.model.setBusy(false);
        this.loading.set(false);
      }),
    ).subscribe((response) => {
      if ('issue' in response) return this.fail(response.issue);
      this.model.refresh(response.value);
    });
  }

  protected preview(): void {
    const catalog = this.catalog();
    if (!catalog || !this.canPreview()) return;
    this.form.markAllAsTouched();
    if (!this.form.valid) return;
    const selection = this.model.selection();
    this.model.setBusy(true);
    this.facade.preview(catalog.draftRevision, selection).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.model.setBusy(false)),
    ).subscribe((response) => {
      if ('issue' in response) return this.fail(response.issue);
      const copy = this.i18n.copy().publication;
      if (response.value.canPublish) this.toast.success({ summary: copy.ready });
      else this.toast.warn({ summary: copy.blockedPlan });
    });
  }

  protected confirmPublication(): void {
    const plan = this.plan();
    if (!plan?.canPublish || this.busy()) return;
    const copy = this.i18n.copy().publication;
    const actions = this.i18n.actions();
    this.confirm.modalDecision({
      header: copy.title,
      message: copy.confirm.replace('{{revision}}', String(plan.revision)).replace('{{count}}', String(plan.selection.length)),
      acceptLabel: actions.publish, rejectLabel: actions.cancel, acceptSeverity: 'success',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((accepted) => {
      if (!accepted || this.busy() || this.plan() !== plan) return;
      this.model.setBusy(true);
      this.facade.publish(plan).pipe(
        takeUntilDestroyed(this.destroyRef), finalize(() => this.model.setBusy(false)),
      ).subscribe((response) => {
        if ('issue' in response) return this.fail(response.issue);
        this.result.set(response.value);
        this.toast.success({ summary: copy.success });
        this.navigation.refreshCommercialPages();
      });
    });
  }

  private fail(issue: CatalogPublicationError): void {
    this.facade.invalidatePublication();
    this.issue.set(issue);
    this.toast.danger({ summary: this.i18n.publicationErrors()[issue.kind], detail: issue.detail });
  }
}
