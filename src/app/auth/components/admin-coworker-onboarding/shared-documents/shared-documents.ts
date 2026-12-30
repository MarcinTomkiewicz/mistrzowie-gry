import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
  ChangeDetectionStrategy,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { provideTranslocoScope } from '@jsverse/transloco';
import { Spinner } from '@primeicons/angular/spinner';
import type { MenuItem } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { IftaLabelModule } from 'primeng/iftalabel';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { finalize, type Observable, type Subscription } from 'rxjs';

import { STATUS_BADGE_CLASS } from '../../../../core/configs/badge-class.config';
import { COWORKER_DOCUMENT_MAX_FILE_SIZE } from '../../../../core/configs/coworker-document.config';
import { PDF_UPLOAD_OPTIONS } from '../../../../core/configs/pdf-upload.config';
import type { IAdminSharedDocument } from '../../../../core/interfaces/i-admin-coworker-onboarding';
import type { IPdfPreview } from '../../../../core/interfaces/i-pdf';
import { AdminCoworkerOnboarding } from '../../../../core/services/admin-coworker-onboarding/admin-coworker-onboarding';
import { DocumentFiles } from '../../../../core/services/document-files/document-files';
import { UiConfirm } from '../../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../../core/services/ui-toast/ui-toast';
import {
  COWORKER_ONBOARDING_SCOPE,
  createCoworkerOnboardingI18n,
} from '../../../../core/translations/coworker-onboarding.i18n';
import { scrollElementIntoViewWhenReady } from '../../../../core/utils/scroll';
import { FileUpload } from '../../../../common/file-upload/file-upload';
import { LoadingOverlay } from '../../../../common/loading-overlay/loading-overlay';
import { PdfThumbnail } from '../../../../common/pdf-thumbnail/pdf-thumbnail';
import { PdfViewerDialog } from '../../../../common/pdf-viewer-dialog/pdf-viewer-dialog';
import {
  DocumentOperations,
  documentFileItem,
} from '../../../common/document-operations/document-operations';
import {
  getOnboardingErrorMessage,
  getOnboardingMutationErrorToast,
} from '../../../common/onboarding-error';
import { ResponsiveTableCell } from '../../../common/responsive-table-cell/responsive-table-cell';
import { ReadError } from '../../../common/read-error/read-error';
import { SharedDocumentConfirmations } from './shared-document-confirmations';

@Component({
  selector: 'app-admin-shared-documents',
  imports: [
    ButtonDirective,
    Spinner,
    SharedDocumentConfirmations,
    ResponsiveTableCell,
    ReadError,
    ReactiveFormsModule,
    IftaLabelModule,
    InputTextModule,
    TableModule,
    ToggleSwitchModule,
    FileUpload,
    LoadingOverlay,
    PdfThumbnail,
    PdfViewerDialog,
    DocumentOperations,
  ],
  templateUrl: './shared-documents.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope(COWORKER_ONBOARDING_SCOPE, 'common')],
})
export class SharedDocuments {
  private readonly files = inject(DocumentFiles);
  private readonly api = inject(AdminCoworkerOnboarding);
  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly editor = viewChild<ElementRef<HTMLElement>>(
    'sharedDocumentEditor',
  );
  private readonly confirmations = viewChild.required(
    SharedDocumentConfirmations,
  );
  private loadRequest?: Subscription;
  private previewRequest?: Subscription;
  private thumbnailRequest?: Subscription;

  protected readonly i18n = createCoworkerOnboardingI18n();
  private readonly documents = signal<readonly IAdminSharedDocument[]>([]);
  protected readonly rows = computed(() =>
    this.documents().map((document) => ({
      document,
      status:
        document.status === 'active'
          ? this.i18n.commonEntityStatuses().active?.masculine
          : this.i18n.commonValues().archived,
      statusClass: 'tag-badge ' + STATUS_BADGE_CLASS[document.status],
      menu: this.createOperations(document),
    })),
  );
  protected readonly editedDocumentId = signal<string | null>(null);
  protected readonly preview = signal<IPdfPreview | null>(null);
  protected readonly replacementThumbnail = signal<IPdfPreview | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly actionsDisabled = computed(
    () => this.loading() || this.busy(),
  );
  protected readonly loadFailed = signal(false);
  protected readonly form = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    assign_after_onboarding: new FormControl(true, { nonNullable: true }),
    file: new FormControl<File | null>(null, Validators.required),
  });
  protected readonly uploadOptions = computed(() => ({
    ...PDF_UPLOAD_OPTIONS,
    maxFileSize: COWORKER_DOCUMENT_MAX_FILE_SIZE,
    disabled: this.busy(),
  }));

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadRequest?.unsubscribe();
    this.loading.set(true);
    this.loadFailed.set(false);
    this.loadRequest = this.api
      .getSharedDocuments()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (documents) => this.documents.set(documents),
        error: () => this.loadFailed.set(true),
      });
  }

  protected edit(document: IAdminSharedDocument | null): void {
    if (document) this.closePreview();
    this.thumbnailRequest?.unsubscribe();
    this.replacementThumbnail.set(null);
    this.editedDocumentId.set(document?.document_id ?? null);
    this.form.reset({
      title: document?.title,
      assign_after_onboarding: document?.assign_after_onboarding,
      file: null,
    });
    if (!document) return;

    if (document.current_version_id) this.openFile(document, 'thumbnail');
    scrollElementIntoViewWhenReady(() => this.editor()?.nativeElement);
  }

  protected save(): void {
    if (this.actionsDisabled()) return;
    this.form.markAllAsTouched();
    const value = this.form.getRawValue();
    if (this.form.invalid || !value.file) return;

    this.runMutation(
      this.api.uploadSharedDocument(
        this.editedDocumentId(),
        value.title,
        value.assign_after_onboarding,
        value.file,
      ),
      () => this.edit(null),
    );
  }

  protected showAssignments(document: IAdminSharedDocument): void {
    this.closePreview();
    this.confirmations().open(document);
  }

  protected closePreview(): void {
    this.previewRequest?.unsubscribe();
    this.preview.set(null);
  }

  private createOperations(document: IAdminSharedDocument): MenuItem[] {
    const common = this.i18n.commonActions();
    const files = document.current_version_id
      ? (['preview', 'download'] as const).map((kind) =>
          documentFileItem(kind, common[kind], () =>
            this.openFile(document, kind),
          ),
        )
      : [];
    if (document.status !== 'active') return files;
    return [
      ...files,
      {
        label: this.i18n.actions().replaceShared,
        icon: 'pi pi-equip',
        command: () => this.edit(document),
      },
      {
        label: common.archive,
        icon: 'pi pi-lockers',
        command: () => this.confirmArchive(document.document_id),
      },
    ];
  }

  private confirmArchive(documentId: string): void {
    this.closePreview();
    const actions = this.i18n.commonActions();
    this.confirm
      .modalDecision({
        header: actions.archive,
        message: this.i18n.dialogs().archiveMessage,
        acceptLabel: actions.archive,
        rejectLabel: actions.cancel,
        acceptSeverity: 'danger',
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((accepted) => {
        if (!accepted || this.actionsDisabled()) return;
        const active = this.documents().some(
          (row) => row.document_id === documentId && row.status === 'active',
        );
        if (!active) return;

        this.runMutation(this.api.archiveSharedDocument(documentId), () => {
          if (this.editedDocumentId() === documentId) this.edit(null);
        });
      });
  }

  private openFile(
    document: IAdminSharedDocument,
    purpose: 'preview' | 'download' | 'thumbnail',
  ): void {
    const thumbnail = purpose === 'thumbnail';
    if (purpose === 'preview') this.confirmations().close();
    if (!thumbnail) this.closePreview();
    const target = thumbnail ? this.replacementThumbnail : this.preview;
    const download = this.api.getSharedSourceDownload(document.document_id);
    const request = this.files
      .openSigned(download, thumbnail ? 'preview' : purpose)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (preview) => {
          if (preview) target.set(preview);
        },
        error: (error: unknown) => {
          const {
            downloadFailedSummary: summary,
            downloadFailedDetail: fallback,
          } = this.i18n.toast();
          this.toast.danger({
            summary,
            detail: getOnboardingErrorMessage(error, this.i18n, fallback),
          });
        },
      });
    if (purpose === 'preview') this.previewRequest = request;
    if (thumbnail) this.thumbnailRequest = request;
  }

  private runMutation(request: Observable<unknown>, after: () => void): void {
    this.busy.set(true);
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => {
          after();
          this.toast.success({
            summary: this.i18n.toast().mutationSuccessSummary,
            detail: this.i18n.commonStatus().changesSaved,
          });
          this.load();
        },
        error: (error: unknown) =>
          this.toast.danger(getOnboardingMutationErrorToast(error, this.i18n)),
      });
  }
}
