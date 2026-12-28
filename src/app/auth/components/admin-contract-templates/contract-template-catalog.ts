import { Component, computed, DestroyRef, effect, inject, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import type { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { switchMap, type Observable } from 'rxjs';

import { FileUpload } from '../../../common/file-upload/file-upload';
import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { PdfViewerDialog } from '../../../common/pdf-viewer-dialog/pdf-viewer-dialog';
import { STATUS_BADGE_CLASS } from '../../../core/configs/badge-class.config';
import { PDF_UPLOAD_OPTIONS } from '../../../core/configs/pdf-upload.config';
import { CONTRACT_TEMPLATE_PDF_MAX_BYTES } from '../../../core/configs/client-contracts.config';
import type { ContractFamily, ContractTemplate } from '../../../core/types/contract-template';
import type { ContractTemplateRow } from '../../../core/types/contract-template-catalog-state';
import { setControlEnabled } from '../../../core/utils/form-controls';
import { contractPdfValidator } from '../../../core/validators/contract-pdf.validator';
import { documentFileItem } from '../../common/document-operations/document-operations';
import { ReadError } from '../../common/read-error/read-error';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractConfigurationEditor } from './contract-configuration-editor';
import { ContractFamilySelect } from './contract-family-select';
import { ContractTemplateTable } from './contract-template-table';
import { ContractTemplatesFacade } from './contract-templates-facade';

@Component({
  selector: 'app-contract-template-catalog',
  imports: [
    ReactiveFormsModule, ButtonModule, DialogModule, ReadError, FileUpload, LoadingOverlay, PdfViewerDialog,
    ContractConfigurationEditor, ContractFamilySelect, ContractTemplateTable,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-template-catalog.html',
})
export class ContractTemplateCatalog {
  private readonly destroyRef = inject(DestroyRef);
  protected readonly catalog = inject(ContractTemplatesFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly uploadForm = new FormGroup({
    family: new FormControl<ContractFamily | null>(null, Validators.required),
    file: new FormControl<File | null>(null, [Validators.required, contractPdfValidator]),
  });
  private readonly editor = viewChild(ContractConfigurationEditor);
  protected readonly editing = signal<ContractTemplate | null>(null);
  protected readonly reassignmentTarget = new FormControl<ContractFamily | null>(null);
  protected readonly reassignmentForm = new FormGroup({ family: this.reassignmentTarget });
  protected readonly reassignmentTargets = computed(() => {
    const change = this.catalog.reassignment();
    const source = change?.state === 'ready' ? change.snapshot.family : change?.template.family;
    return this.catalog.families().filter(({ family }) => family !== source);
  });
  protected readonly rows = computed<ContractTemplateRow[]>(() => {
    const families = this.catalog.familiesByKey();
    const statusClasses = {
      staged: STATUS_BADGE_CLASS.pending,
      active: STATUS_BADGE_CLASS.active,
      retired: STATUS_BADGE_CLASS.withdrawn,
    };
    return this.catalog.templates().map((template) => ({
      template,
      familyLabel: families.get(template.family)?.label,
      statusLabel: this.i18n.templateStatusLabel(template.status),
      statusClass: `tag-badge ${statusClasses[template.status]}`,
      menu: this.createOperations(template),
    }));
  });
  protected readonly uploadOptions = { ...PDF_UPLOAD_OPTIONS, maxFileSize: CONTRACT_TEMPLATE_PDF_MAX_BYTES };

  constructor() {
    effect(() => setControlEnabled(this.uploadForm, this.catalog.canAct()));
    effect(() => setControlEnabled(this.reassignmentTarget,
      !!this.catalog.assignmentContext() && !this.catalog.reassignment()?.review && this.reassignmentTargets().length > 0));
  }

  canDeactivate(): boolean | Observable<boolean> {
    if (this.catalog.saving()) return false;
    return this.editor()?.guardUnsavedChanges() ?? true;
  }

  protected addTemplate(): void {
    if (!this.catalog.canAct()) return;
    this.uploadForm.markAllAsTouched();
    const { family, file } = this.uploadForm.getRawValue();
    if (this.uploadForm.invalid || family === null || file === null || !this.catalog.hasFamilyInstance(family)) return;

    this.catalog.upload({ family, file }).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(() => this.uploadForm.controls.file.reset());
  }

  private configure(template: ContractTemplate): void {
    if (!this.catalog.canAct() || this.editing()) return;
    this.editing.set(template);
  }

  private createOperations(template: ContractTemplate): MenuItem[] {
    const { preview, download, configure, delete: deleteLabel } = this.i18n.actions();
    const menu: MenuItem[] = [{
      label: template.status === 'staged' ? configure : this.i18n.editor().configuration,
      icon: 'pi pi-blacksmith',
      command: () => this.configure(template),
    }];
    if (template.status === 'staged' || template.status === 'active') {
      menu.push(
        documentFileItem('preview', preview, () => this.catalog.openFile(template.template_id, true)),
        documentFileItem('download', download, () => this.catalog.openFile(template.template_id, false)),
      );
    }
    if (template.status === 'staged') {
      menu.push({ label: this.i18n.reassignment().title, icon: 'pi pi-trade', command: () => {
        if (!this.catalog.canAct()) return;
        this.reassignmentTarget.reset();
        this.catalog.openReassignment(template);
      } });
    }
    if (template.can_delete) {
      menu.push({ label: deleteLabel, icon: 'pi pi-demolish', command: () => this.confirmTemplateDeletion(template) });
    }
    return menu;
  }

  private confirmTemplateDeletion(template: ContractTemplate): void {
    if (!this.catalog.canAct() || !template.can_delete) return;
    const { deletion } = this.i18n.copy();
    const message = template.status === 'active' ? deletion.confirmActive : deletion.confirm;
    this.catalog.confirmDeletion(message.replace('{{filename}}', () => template.original_filename)).pipe(
      switchMap(() => this.catalog.deleteTemplate(template)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
  }
}
