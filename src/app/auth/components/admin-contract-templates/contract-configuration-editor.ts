import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { ReadError } from '../../common/read-error/read-error';
import { Component, computed, DestroyRef, effect, inject, input, output, signal, untracked, type AnimationCallbackEvent } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { filter } from 'rxjs';

import { ItemEditorActions } from '../../../common/item-editor-actions/item-editor-actions';
import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { PdfViewerDialog } from '../../../common/pdf-viewer-dialog/pdf-viewer-dialog';
import { PDF_MIME_TYPE } from '../../../core/configs/pdf-upload.config';
import { CONFIGURATION_LIMITS } from '../../../core/configs/client-contracts.config';
import {
  contractCalculationSourceIds, findInvalidCalculationDependency, updateContractFields,
} from '../../../core/domain/client-contracts/contract-template-fields';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ContractTemplate } from '../../../core/types/contract-template';
import { findContractOption, matchesPlacementField } from '../../../core/domain/client-contracts/contract-template-validation';
import type { IPdfPreview } from '../../../core/interfaces/i-pdf';
import type { GeometryChange } from '../../../core/types/contract-pdf';
import type { ContractField, ContractPlacement } from '../../../core/types/contract-template-configuration';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractConfigurationFacade } from './contract-configuration-facade';
import { contractDependencyLabels, contractPlacementRows } from './contract-configuration-fields';
import { ContractFieldEditor } from './contract-field-editor';
import { ContractGeneratedPdf } from './contract-generated-pdf';
import { ContractPlacementOverlay } from './contract-placement-overlay';
import { ContractPlacementProperties } from './contract-placement-properties';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractTemplatesFacade } from './contract-templates-facade';
import { ContractValuesForm } from './contract-values-form';

@Component({
  selector: 'app-contract-configuration-editor',
  imports: [
    ResponsiveTableCell, ReadError, FormsModule, ButtonModule, DialogModule, SelectModule, TableModule, ItemEditorActions, LoadingOverlay, PdfViewerDialog,
    ContractFieldEditor, ContractGeneratedPdf, ContractPlacementOverlay, ContractPlacementProperties, ContractValuesForm,
  ],
  providers: [ContractConfigurationFacade, ContractPreparationFacade],
  templateUrl: './contract-configuration-editor.html',
})
export class ContractConfigurationEditor {
  readonly template = input.required<ContractTemplate>();
  readonly closed = output<void>();

  protected readonly facade = inject(ContractConfigurationFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();
  private readonly catalog = inject(ContractTemplatesFacade);
  protected readonly familyLabel = computed(() => {
    const revision = this.facade.remote() ?? this.facade.loaded()?.revision;
    return revision ? this.catalog.familiesByKey().get(revision.family)?.label : undefined;
  });
  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);

  private readonly properties = signal<string | number | null>(null);
  protected readonly drawFieldId = signal<string | null>(null);
  protected readonly pdfPlacementIndex = signal<number | null>(null);
  protected readonly sourceId = signal<string | null>(null);
  protected readonly drawOption = signal<string | null>(null);
  protected readonly drawMode = signal(true);
  protected readonly previewFormId = 'contract-example-values';
  protected readonly limits = CONFIGURATION_LIMITS;
  protected readonly layoutInitialPage = signal<number | null>(null);
  protected readonly fields = computed(() => this.facade.draft()?.fields ?? []);
  protected readonly fieldsById = computed(() => new Map(this.fields().map((field, position) => [
    field.id, { field, position, label: this.i18n.fieldLabel(field.label) },
  ])));
  private readonly mappableFields = computed(() => new Map(
    [...this.fieldsById()].filter(([, { field }]) => !field.formOnly),
  ));
  protected readonly fieldOptions = computed(() => Array.from(this.mappableFields(), ([id, { label }]) => ({ id, label })));
  protected readonly dependencies = computed(() => contractDependencyLabels(this.fieldsById(), this.i18n.values()));
  protected readonly calculationSources = computed(() => contractCalculationSourceIds(this.fields()));
  protected readonly fieldId = computed(() => {
    const selection = this.properties();
    return typeof selection === 'string' ? selection : null;
  });
  protected readonly placementIndex = computed(() => {
    const selection = this.properties();
    return typeof selection === 'number' ? selection : null;
  });
  private readonly fieldIndex = computed(() => this.fieldsById().get(this.fieldId() ?? '')?.position ?? -1);
  protected readonly field = computed<ContractField | undefined>(() => this.fields()[this.fieldIndex()]);
  protected readonly drawField = computed(() => this.mappableFields().get(this.drawFieldId() ?? '')?.field);
  protected readonly earlier = computed(() => this.fields().slice(0, this.fieldIndex()));
  protected readonly placementRows = computed(() => contractPlacementRows(
    this.facade.draft()?.placements ?? [], this.fieldsById(), this.i18n.values().notProvided,
  ));
  protected readonly hasPlacementOptions = computed(() => this.placementRows().some(({ optionLabel }) => !!optionLabel));
  protected readonly trackProperty = (_index: number, row: ContractField | { index: number }) =>
    'id' in row ? row.id : row.index;
  protected readonly placement = computed(() => {
    const index = this.placementIndex();
    return index === null ? null : this.facade.draft()?.placements[index] ?? null;
  });
  protected readonly placementField = computed(() => this.fieldsById().get(this.placement()?.fieldId ?? '')?.field);
  protected readonly sources = computed(() => {
    const revision = this.facade.loaded()?.revision;
    return revision ? this.catalog.templates().filter((row) =>
      row.family === revision.family && row.template_id !== revision.template_id) : [];
  });
  protected readonly layoutPreview = signal<IPdfPreview | null>(null);
  protected readonly canDraw = computed(() =>
    this.facade.editable() && this.drawMode() && !!this.drawField() &&
    (this.facade.draft()?.placements.length ?? 0) < this.limits.placements);

  constructor() {
    effect(() => {
      const template = this.template();
      untracked(() => this.facade.load(template));
    });
    effect((cleanup) => {
      const snapshot = this.facade.loaded();
      if (this.layoutInitialPage() === null || !snapshot?.pdfBytes || this.facade.familyChanged()) {
        this.layoutPreview.set(null);
        return;
      }
      const url = URL.createObjectURL(new Blob([snapshot.pdfBytes], { type: PDF_MIME_TYPE }));
      this.layoutPreview.set({ url, title: snapshot.original_filename });
      cleanup(() => URL.revokeObjectURL(url));
    });
  }

  protected toggleProperties(panel: string | number, event?: Event): void {
    if (event instanceof KeyboardEvent) {
      event.preventDefault();
      if (event.repeat) return;
    }
    this.properties.set(this.properties() === panel ? null : panel);
  }

  protected collapseProperties({ target, animationComplete }: AnimationCallbackEvent): void {
    target.setAttribute('inert', '');
    target.removeAttribute('id');
    target.classList.add('animate-grid-leave');
    void Promise.allSettled(target.getAnimations().map((animation) => animation.finished)).then(() => animationComplete());
  }

  protected selectDrawField(id: string | null): void {
    if (id !== null && !this.mappableFields().has(id)) return;
    if (this.drawFieldId() === id) return;
    this.drawFieldId.set(id);
    this.drawOption.set(null);
  }

  protected openLayout(): void {
    const index = this.placementIndex() ?? this.pdfPlacementIndex();
    const placement = index === null ? undefined : this.facade.draft()?.placements[index];
    this.pdfPlacementIndex.set(index);
    this.layoutInitialPage.set(placement?.page ?? 1);
  }

  protected addField(): void {
    const draft = this.facade.draft();
    if (!draft || !this.facade.editable() || this.facade.pending() || draft.fields.length >= this.limits.fields) return;
    let sequence = draft.fields.length + 1;
    while (draft.fields.some(({ id }) => id === 'field_' + sequence)) sequence++;
    const id = 'field_' + sequence;
    this.updateFields([...draft.fields, { id, label: '', kind: 'text',
      required: false, options: [], visibleWhen: null, rules: {} }]);
    this.properties.set(id);
  }

  protected applyField(field: ContractField): void {
    const draft = this.facade.draft();
    const previous = this.fieldsById().get(field.id)?.field;
    if (!draft || !previous || !this.facade.editable() || this.facade.pending()) return;

    const fields = draft.fields.map((item) => item.id === field.id ? field : item);
    if (field.formOnly && !previous.formOnly && draft.placements.some(({ fieldId }) => fieldId === field.id)) {
      const template = this.template();
      const copy = this.i18n.editor();
      this.confirmAction(copy.formOnlyWarning, this.i18n.actions().confirm, () => {
        if (this.template() !== template || this.facade.draft() !== draft ||
            !this.facade.editable() || this.facade.pending()) {
          this.toast.danger({ summary: copy.formOnlyChangeNotApplied });
          return;
        }
        this.updateFields(fields);
      }, { header: copy.formOnly, acceptSeverity: 'danger' });
      return;
    }

    this.updateFields(fields);
  }

  protected removeField(fieldId: string): void {
    this.updateFields(this.fields().filter(({ id }) => id !== fieldId));
  }

  protected moveField(fieldId: string, delta: number): void {
    if (!this.facade.editable() || this.facade.pending()) return;
    const fields = [...this.fields()];
    const index = fields.findIndex(({ id }) => id === fieldId);
    const other = index + delta;
    if (index < 0 || other < 0 || other >= fields.length) return;
    [fields[index], fields[other]] = [fields[other], fields[index]];
    if (fields.some((field, position) => field.visibleWhen !== null &&
      !fields.slice(0, position).some(({ id }) => id === field.visibleWhen?.fieldId))) {
      this.toast.danger({ summary: this.i18n.editor().invalidOrder });
      return;
    }
    this.updateFields(fields);
  }

  protected geometry(change: GeometryChange): void {
    const draft = this.facade.draft();
    if (!draft || !this.facade.editable() || this.facade.pending()) return;
    if (change.index !== null) {
      const placement = draft.placements[change.index];
      if (placement) this.replacePlacement(change.index, { ...placement, ...change.area });
      return;
    }
    const field = this.drawField();
    if (!field || !this.canDraw()) return;
    const base = { ...change.area, fieldId: field.id, page: change.page };
    const option = this.drawOption();
    const placement: ContractPlacement = field.kind === 'checkbox' || (field.kind === 'select' && option !== null)
      ? { ...base, kind: 'checkbox', optionValue: field.kind === 'checkbox' ? null : option }
      : { ...base, kind: 'text', multiline: field.kind === 'multiline', font: { family: 'regular', sizePt: 11, minSizePt: 8 } };
    this.facade.update({ ...draft, placements: [...draft.placements, placement] });
    this.pdfPlacementIndex.set(draft.placements.length);
  }

  protected removePlacement(): void {
    const index = this.placementIndex();
    const draft = this.facade.draft();
    if (!draft || index === null || !this.facade.editable() || this.facade.pending()) return;
    this.remapPlacementSelection([...draft.placements.keys()].filter((position) => position !== index));
    this.facade.update({ ...draft, placements: draft.placements.filter((_, position) => index !== position) });
  }

  protected copyFromSource(): void {
    const source = this.sourceId();
    if (!source) return;
    const copy = () => {
      this.facade.copy(source).subscribe(() => this.resetSelection());
    };
    if (this.facade.loaded()?.revision.configuration || this.facade.dirty()) {
      this.confirmAction(this.i18n.editor().copyWarning, this.i18n.editor().copyDraft, copy);
    } else {
      copy();
    }
  }

  protected reload(): void {
    if (this.facade.pending()) return;
    const load = () => {
      this.resetSelection();
      this.sourceId.set(null);
      this.layoutInitialPage.set(null);
      this.catalog.refresh();
      this.facade.load(this.template());
    };
    if (this.facade.dirty()) this.confirmDiscard(load);
    else load();
  }

  protected activate(): void {
    const preview = this.facade.activationPreview();
    if (!preview) return;
    const copy = this.i18n.copy().activation;
    const message = copy.message.replace('{{filename}}', () => this.template().original_filename);
    this.confirmAction(message + ' ' + this.i18n.editor().previewConfirmation,
      this.i18n.actions().activate, () => {
        this.facade.activate(preview).subscribe(() => {
          this.toast.success({ summary: this.i18n.copy().activated });
          this.closed.emit();
        });
      }, { header: copy.title });
  }

  protected close(): void {
    if (this.facade.pending()) return;
    if (this.facade.dirty()) {
      this.confirmDiscard(() => this.closed.emit());
    } else {
      this.closed.emit();
    }
  }

  private updateFields(fields: ContractField[]): void {
    const draft = this.facade.draft();
    if (!draft || !this.facade.editable() || this.facade.pending()) return;
    const conflict = findInvalidCalculationDependency(fields);
    if (conflict) {
      const summary = this.i18n.calculation().dependencyConflict.replace('{{field}}', () => this.i18n.fieldLabel(conflict.label));
      this.toast.danger({ summary });
      return;
    }
    const { configuration, retainedIndices } = updateContractFields(draft, fields);
    if (this.fieldId() !== null && !fields.some(({ id }) => id === this.fieldId())) this.properties.set(null);
    const target = fields.find(({ id }) => id === this.drawFieldId());
    if (!target || target.formOnly) this.selectDrawField(null);
    else if (!findContractOption(target, this.drawOption())) this.drawOption.set(null);
    this.remapPlacementSelection(retainedIndices);
    this.facade.update(configuration);
  }

  private remapPlacementSelection(retainedIndices: readonly number[]): void {
    const panel = this.placementIndex();
    if (panel !== null) {
      const index = retainedIndices.indexOf(panel);
      this.properties.set(index < 0 ? null : index);
    }
    const selected = this.pdfPlacementIndex();
    if (selected !== null) {
      const index = retainedIndices.indexOf(selected);
      this.pdfPlacementIndex.set(index < 0 ? null : index);
    }
  }

  private resetSelection(): void {
    this.properties.set(null);
    this.selectDrawField(null);
    this.pdfPlacementIndex.set(null);
  }

  protected replacePlacement(index: number | null, position: ContractPlacement): void {
    const draft = this.facade.draft();
    const field = this.fieldsById().get(position.fieldId)?.field;
    if (draft && index !== null && draft.placements[index]?.fieldId === position.fieldId && field &&
        matchesPlacementField(field, position.kind, position.kind === 'checkbox' ? position.optionValue : null)) {
      this.facade.update({ ...draft, placements: draft.placements.map((placement, i) => i === index ? position : placement) });
    }
  }

  private confirmDiscard(action: () => void): void {
    const copy = this.i18n.editor();
    this.confirmAction(copy.discardDraft, copy.discardChanges, action, { acceptSeverity: 'danger' });
  }

  private confirmAction(message: string, acceptLabel: string, action: () => void,
    { header = acceptLabel, acceptSeverity = 'success' }: { header?: string; acceptSeverity?: 'success' | 'danger' } = {},
  ): void {
    this.confirm.modalDecision({ header, message, acceptLabel, rejectLabel: this.i18n.actions().cancel,
      acceptSeverity }).pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef)).subscribe(action);
  }

  private readonly destroyRef = inject(DestroyRef);
}
