import { DOCUMENT } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { provideTranslocoScope } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { finalize, Observable } from 'rxjs';

import { CommercialConstantAdmin } from '../../../../core/services/commercial-constant-admin/commercial-constant-admin';
import { UiConfirm } from '../../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../../core/services/ui-toast/ui-toast';
import type {
  CommercialConstantAdminItem,
  CommercialConstantsPublishResult,
  CommercialConstantValue,
  CommercialConstantValueType,
} from '../../../../core/types/commercial-constant-admin';
import type { CommercialConstantEditorSave } from '../../../../core/types/commercial-constant-editor-form';
import type { CommonDurationUnitTranslations } from '../../../../core/types/i18n/common';
import { formatTimestampLabel } from '../../../../core/utils/date';
import { LoadingOverlay } from '../../../../common/loading-overlay/loading-overlay';
import { ResponsiveTableCell } from '../../../common/responsive-table-cell/responsive-table-cell';
import { createAdminCommercialConstantsI18n } from '../admin-commercial-constants.i18n';
import { CommercialConstantEditor } from '../commercial-constant-editor/commercial-constant-editor';

type ConstantAction = 'save' | 'delete' | 'publish';

@Component({
  selector: 'app-commercial-constant-list',
  imports: [
    RouterLink,
    ButtonModule,
    TableModule,
    LoadingOverlay,
    ResponsiveTableCell,
    CommercialConstantEditor,
  ],
  templateUrl: './commercial-constant-list.html',
  providers: [provideTranslocoScope('adminCommercialPages', 'common')],
})
export class CommercialConstantList {
  private readonly destroyRef = inject(DestroyRef);
  private readonly constants = inject(CommercialConstantAdmin);
  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly document = inject(DOCUMENT);

  protected readonly i18n = createAdminCommercialConstantsI18n();
  protected readonly rows = signal<CommercialConstantAdminItem[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly hasLoadError = signal(false);
  protected readonly errorDetail = signal<string | null>(null);
  protected readonly activeAction = signal<{ kind: ConstantAction; id: string | null } | null>(null);
  protected readonly publicationResult = signal<CommercialConstantsPublishResult | null>(null);
  protected readonly editorVisible = signal(false);
  protected readonly selectedConstant =
    signal<CommercialConstantAdminItem | null>(null);
  protected readonly draftConstants = computed(() =>
    this.rows().filter((constant) => constant.hasDraftChanges),
  );
  protected readonly isSaving = computed(() => this.activeAction()?.kind === 'save');
  protected readonly isBusy = computed(
    () => this.isLoading() || this.activeAction() !== null,
  );
  protected readonly rowVms = computed(() => {
    const values = this.i18n.commonValues();
    const status = this.i18n.status();
    const published = this.i18n.commonEntityStatuses().published?.feminine;
    const units = this.i18n.durationUnit();

    return this.rows().map((constant) => ({
      constant,
      typeLabel:
        constant.valueType === 'duration'
          ? this.i18n.commonLabels().duration
          : this.i18n.valueType()[constant.valueType],
      draftValueLabel: formatValue(
        constant.draftValue,
        constant.valueType,
        values.notAvailable,
        units,
      ),
      publishedValueLabel: formatValue(
        constant.publishedValue,
        constant.valueType,
        values.notAvailable,
        units,
      ),
      publicationLabel: constant.isPublished
        ? published
        : status.unpublished,
      publicationClass: constant.isPublished
        ? 'tag-badge tag-badge--success'
        : 'tag-badge tag-badge--warn',
      draftLabel: constant.hasDraftChanges
        ? status.draftChanged
        : status.draftCurrent,
      draftClass: constant.hasDraftChanges
        ? 'tag-badge tag-badge--warn'
        : 'tag-badge tag-badge--success',
      draftUpdatedAtLabel:
        formatTimestampLabel(constant.draftUpdatedAt) ?? values.notAvailable,
      draftUpdatedByLabel: constant.draftUpdatedBy ?? values.notAvailable,
      publishedAtLabel:
        formatTimestampLabel(constant.publishedAt) ?? values.notAvailable,
      publishedByLabel: constant.publishedBy ?? values.notAvailable,
    }));
  });

  constructor() {
    this.loadConstants();
  }

  protected loadConstants(): void {
    this.isLoading.set(true);
    this.hasLoadError.set(false);
    this.errorDetail.set(null);

    this.constants
      .getList()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (constants) => this.rows.set(constants),
        error: (error: unknown) => {
          this.rows.set([]);
          this.hasLoadError.set(true);
          this.showFailure('load', error);
        },
      });
  }

  protected openEditor(constant: CommercialConstantAdminItem | null): void {
    this.errorDetail.set(null);
    this.selectedConstant.set(constant);
    this.editorVisible.set(true);
  }

  protected closeEditor(): void {
    this.editorVisible.set(false);
    this.selectedConstant.set(null);
    this.errorDetail.set(null);
  }

  protected saveConstant({ constantId, payload }: CommercialConstantEditorSave): void {
    this.write('save', constantId, this.constants.save(constantId, payload), () => {
      this.closeEditor();
      const toast = this.i18n.toast();
      this.toast.success({ summary: toast.saveSuccessSummary, detail: toast.saveSuccessDetail });
    });
  }

  protected publish(constant?: CommercialConstantAdminItem): void {
    const ids = constant ? [constant.id] : this.draftConstants().map(item => item.id);
    if (!ids.length) return;

    this.write('publish', constant?.id ?? null, this.constants.publish(ids), result => {
      this.publicationResult.set(result);
      if (!result.changed) {
        this.toast.info({ summary: this.i18n.status().noChanges });
        return;
      }

      const toast = this.i18n.toast();
      this.toast.success({ summary: toast.publishSuccessSummary, detail: toast.publishSuccessDetail });
    });
  }

  protected confirmDelete(
    event: Event,
    constant: CommercialConstantAdminItem,
  ): void {
    if (this.isBusy() || !constant.canDelete) {
      return;
    }

    this.confirm.dangerDecision(event, {
      message: this.i18n
        .confirmation()
        .delete.replace('{{token}}', constant.syntax),
      acceptLabel: this.i18n.commonActions().delete,
      rejectLabel: this.i18n.commonActions().cancel,
      accept: () => this.write('delete', constant.id, this.constants.delete(constant.id), () => {
        const toast = this.i18n.toast();
        this.toast.success({ summary: toast.deleteSuccessSummary, detail: toast.deleteSuccessDetail });
      }),
    });
  }

  protected async copyToken(
    constant: CommercialConstantAdminItem,
  ): Promise<void> {
    const clipboard = this.document.defaultView?.navigator.clipboard;
    const toast = this.i18n.toast();

    try {
      if (!clipboard) {
        throw new Error('Clipboard API is unavailable.');
      }

      await clipboard.writeText(constant.syntax);
      this.toast.success({
        summary: toast.copySuccessSummary,
        detail: toast.copySuccessDetail.replace('{{token}}', constant.syntax),
      });
    } catch {
      this.toast.danger({
        summary: toast.copyFailedSummary,
        detail: toast.copyFailedDetail,
      });
    }
  }

  private write<T>(
    action: ConstantAction,
    id: string | null,
    request: Observable<T>,
    handleResult: (result: T) => void,
  ): void {
    if (this.isBusy()) return;
    this.activeAction.set({ kind: action, id });
    this.errorDetail.set(null);
    this.publicationResult.set(null);

    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.activeAction.set(null)),
    ).subscribe({
      next: result => {
        handleResult(result);
        this.loadConstants();
      },
      error: (error: unknown) => this.showFailure(action, error),
    });
  }

  private showFailure(action: ConstantAction | 'load', error: unknown): void {
    const summary = action === 'load'
      ? this.i18n.page().loadErrorTitle
      : this.i18n.toast()[`${action}FailedSummary`];
    const detail = this.i18n.failureDetail(action, error);
    this.errorDetail.set(detail);
    this.toast.danger({ summary, detail });
  }
}

function formatValue(
  value: CommercialConstantValue | null,
  valueType: CommercialConstantValueType,
  notAvailable: string,
  { hoursShort, minutesShort }: CommonDurationUnitTranslations,
): string {
  if (value === null) {
    return notAvailable;
  }

  if (valueType !== 'duration' || typeof value !== 'number') {
    return String(value);
  }

  return value % 60 === 0
    ? `${value / 60} ${hoursShort}`
    : `${value} ${minutesShort}`;
}
