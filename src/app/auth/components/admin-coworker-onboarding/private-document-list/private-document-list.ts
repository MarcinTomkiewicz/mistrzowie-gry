import { ResponsiveTableCell } from '../../../common/responsive-table-cell/responsive-table-cell';
import { Component, computed, effect, input, output, type OnChanges, type SimpleChanges, ChangeDetectionStrategy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import type { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { FloatLabelModule } from 'primeng/floatlabel';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressBarModule } from 'primeng/progressbar';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { map } from 'rxjs';

import { STATUS_BADGE_CLASS } from '../../../../core/configs/badge-class.config';
import { DEFAULT_COWORKER_DOCUMENT_CATEGORY } from '../../../../core/configs/coworker-onboarding.config';
import type {
  IAdminCoworkerDocumentCategory,
  IAdminCoworkerOnboardingDocument,
} from '../../../../core/interfaces/i-admin-coworker-onboarding';
import { createCoworkerOnboardingI18n } from '../../../../core/translations/coworker-onboarding.i18n';
import type {
  CoworkerDocumentAssignmentStatus,
  CoworkerDocumentDownloadTarget,
  CoworkerOnboardingLifecycleStatus,
} from '../../../../core/types/coworker-onboarding';
import { setControlEnabled, setControlValue } from '../../../../core/utils/form-controls';
import { normalizeText } from '../../../../core/utils/normalize-text';
import { stablePartition } from '../../../../core/utils/stable-partition';
import { DocumentOperations, documentFileItem } from '../../../common/document-operations/document-operations';
import { isCurrentDocumentVersion } from '../document-version';
import type { PrivateDocumentZipProgress } from '../private-document-zip';

export type PrivateDocumentOperation = {
  readonly document: IAdminCoworkerOnboardingDocument;
} & (
  | { readonly kind: 'preview' | 'download'; readonly target: CoworkerDocumentDownloadTarget }
  | { readonly kind: 'accept' | 'reject' | 'remove' | 'reclassify' }
);

export interface PrivateDocumentDownloadBatch {
  readonly documents: readonly IAdminCoworkerOnboardingDocument[];
  readonly target: CoworkerDocumentDownloadTarget;
}

@Component({
  selector: 'app-private-document-list',
  imports: [
    ResponsiveTableCell, ReactiveFormsModule, ButtonModule, CheckboxModule, FloatLabelModule, InputTextModule,
    ProgressBarModule, SelectModule, TableModule, ToggleSwitchModule, DocumentOperations,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './private-document-list.html',
})
export class PrivateDocumentList implements OnChanges {
  readonly onboardingId = input.required<string>();
  readonly documents = input.required<readonly IAdminCoworkerOnboardingDocument[]>();
  readonly categories = input.required<readonly IAdminCoworkerDocumentCategory[]>();
  readonly onboardingStatus = input.required<CoworkerOnboardingLifecycleStatus>();
  readonly busy = input(false);
  readonly categoryLoading = input(false);
  readonly categoryEditingEnabled = input(false);
  readonly zipProgress = input<PrivateDocumentZipProgress | null>(null);
  readonly operation = output<PrivateDocumentOperation>();
  readonly bulkCategoryRequested = output<readonly IAdminCoworkerOnboardingDocument[]>();
  readonly zipRequested = output<PrivateDocumentDownloadBatch>();

  protected readonly i18n = createCoworkerOnboardingI18n();
  protected readonly filterForm = new FormGroup({
    searchText: new FormControl('', { nonNullable: true }),
    category: new FormControl<string | null>(null),
    status: new FormControl<CoworkerDocumentAssignmentStatus | 'unassigned' | null>(null),
    hideRejected: new FormControl(true, { nonNullable: true }),
  });
  private readonly filters = toSignal(
    this.filterForm.valueChanges.pipe(map(() => this.filterForm.getRawValue())),
    { initialValue: this.filterForm.getRawValue() },
  );
  protected readonly statusOptions = computed(() => [
    ...Object.entries(this.i18n.assignmentStatuses() ?? {}).map(([value, label]) => ({ value, label })),
    { value: 'unassigned', label: this.i18n.fields().noAssignment },
  ]);
  protected readonly categoryOptions = computed(() => {
    const retiredLabel = this.i18n.commonEntityStatuses().withdrawn?.feminine;
    return this.categories().map(category => ({
      value: category.category_key,
      label: category.status === 'retired' && retiredLabel
        ? `${category.category_name} (${retiredLabel})`
        : category.category_name,
    }));
  });
  protected readonly rows = computed(() => {
    const categoryNames = new Map(this.categoryOptions().map(({ value, label }) => [value, label]));
    const { searchText, category, status, hideRejected } = this.filters();
    const query = normalizeText(searchText)?.toLocaleLowerCase('pl');
    const assignment = this.i18n.assignmentStatuses();
    const { requiredAction } = this.i18n.statuses();
    const documents = this.documents().filter((document) =>
      (!query || document.title.toLocaleLowerCase('pl').includes(query)) &&
      (!category || (document.category ?? DEFAULT_COWORKER_DOCUMENT_CATEGORY) === category) &&
      (!status || (document.assignment_status ?? 'unassigned') === status) &&
      (!hideRejected || document.assignment_status !== 'rejected'),
    );
    const rows = documents.map((document) => {
      const current = isCurrentDocumentVersion(document);
      const status = document.assignment_status;
      return {
        document,
        current,
        selectable: current && document.document_status === 'active',
        category: categoryNames.get(document.category ?? DEFAULT_COWORKER_DOCUMENT_CATEGORY),
        statusLabel: status ? assignment && assignment[status] : this.i18n.fields().noAssignment,
        statusClass: status ? 'tag-badge text-wrap ' + STATUS_BADGE_CLASS[status] : '',
        actionLabel: document.required_action ? requiredAction?.[document.required_action] : null,
        menu: this.createOperations(document, current),
      };
    });
    return stablePartition(rows, (row) => row.current);
  });
  protected readonly selectable = computed(() => new Map(
    this.rows().filter((row) => row.selectable).map(({ document }) => [document.document_id, document]),
  ));
  protected readonly selectedIds = new FormControl<string[]>([], { nonNullable: true });
  protected readonly selectAll = new FormControl(false, { nonNullable: true });
  private readonly selectedIdSet = toSignal(this.selectedIds.valueChanges.pipe(map(ids => new Set(ids))), {
    initialValue: new Set<string>(),
  });
  protected readonly selectedDocuments = computed(() =>
    [...this.selectable().values()].filter(({ document_id }) => this.selectedIdSet().has(document_id)),
  );
  protected readonly allSelected = computed(() =>
    this.selectable().size > 0 && this.selectedDocuments().length === this.selectable().size,
  );
  protected readonly someSelected = computed(() => this.selectedDocuments().length > 0 && !this.allSelected());
  protected readonly missingSigned = computed(() =>
    this.selectedDocuments().filter(({ assignment_id, signed_original_filename }) =>
      !assignment_id || !signed_original_filename,
    ).length,
  );
  protected readonly zipProgressLabel = computed(() => {
    const progress = this.zipProgress();
    return progress ? this.i18n.adminDetail().bulk.zipProgress
      .replace('{{completed}}', String(progress.completed))
      .replace('{{total}}', String(progress.total)) : '';
  });

  constructor() {
    effect(() => {
      const documents = this.selectable();
      const retained = this.selectedIds.value.filter(id => documents.has(id));
      if (retained.length !== this.selectedIds.value.length) this.selectedIds.setValue(retained);
    });
    effect(() => {
      const enabled = !this.busy();
      setControlEnabled(this.selectedIds, enabled);
      setControlEnabled(this.selectAll, enabled && this.selectable().size > 0);
    });
    effect(() => this.selectAll.setValue(this.allSelected(), { emitEvent: false }));
  }

  ngOnChanges(changes: SimpleChanges<PrivateDocumentList>): void {
    if (changes.onboardingId) {
      this.selectedIds.reset();
      this.filterForm.reset();
    }
  }

  protected onStatusChange(): void {
    const { status, hideRejected } = this.filterForm.controls;
    if (status.value === 'rejected' && hideRejected.value) setControlValue(hideRejected, false);
  }

  protected onHideRejectedChange(): void {
    const { status, hideRejected } = this.filterForm.controls;
    if (hideRejected.value && status.value === 'rejected') setControlValue(status, null);
  }

  protected preview(document: IAdminCoworkerOnboardingDocument): void {
    this.operation.emit({ document, kind: 'preview', target: 'source' });
  }

  protected toggleVisible(): void {
    if (this.selectAll.disabled || this.busy()) {
      this.selectAll.setValue(this.allSelected(), { emitEvent: false });
      return;
    }
    setControlValue(this.selectedIds, this.selectAll.value ? [...this.selectable().keys()] : []);
  }

  protected downloadSelected(target: CoworkerDocumentDownloadTarget): void {
    const documents = this.selectedDocuments();
    if (this.busy() || !documents.length ||
        (target === 'signed' && this.missingSigned() === documents.length)) return;
    this.zipRequested.emit({ documents, target });
  }

  private createOperations(document: IAdminCoworkerOnboardingDocument, current: boolean): MenuItem[] {
    const actions = this.i18n.actions();
    const items: MenuItem[] = [];
    if (document.original_filename) {
      items.push(documentFileItem('download', this.i18n.commonActions().download, () => this.operation.emit({ document, kind: 'download', target: 'source' })));
    }
    if (document.signed_original_filename) {
      items.push(
        documentFileItem('preview', actions.previewSigned, () => this.operation.emit({ document, kind: 'preview', target: 'signed' }), 'pi pi-evil-book'),
        documentFileItem('download', actions.downloadSigned, () => this.operation.emit({ document, kind: 'download', target: 'signed' })),
      );
    }
    if (current && document.assignment_id && document.assignment_status === 'submitted') {
      items.push(
        {
          label: this.i18n.commonActions().accept, icon: 'pi pi-check',
          command: () => this.operation.emit({ document, kind: 'accept' }),
        },
        {
          label: this.i18n.commonActions().reject, icon: 'pi pi-times',
          command: () => this.operation.emit({ document, kind: 'reject' }),
        },
      );
    }
    if (current && document.document_status === 'active' && this.categoryEditingEnabled()) {
      items.push({
        label: this.i18n.categories().change, icon: 'pi pi-quill',
        command: () => this.operation.emit({ document, kind: 'reclassify' }),
      });
    }
    if (current && document.source === 'uploaded' && this.onboardingStatus() === 'in_progress') {
      items.push({
        label: actions.removeDocument, icon: 'pi pi-trash',
        command: () => this.operation.emit({ document, kind: 'remove' }),
      });
    }
    return items;
  }
}
