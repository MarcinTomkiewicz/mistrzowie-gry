import { Component, computed, DestroyRef, effect, inject, input, output, signal, untracked, viewChild, viewChildren, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { type AbstractControl, FormControl, ReactiveFormsModule, ValueChangeEvent } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { filter, map, type Observable, of } from 'rxjs';

import { ItemEditorActions } from '../../../common/item-editor-actions/item-editor-actions';
import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { CONFIGURATION_LIMITS } from '../../../core/configs/client-contracts.config';
import { contractFieldScope } from '../../../core/domain/client-contracts/contract-field-scope';
import { partitionContractFields } from '../../../core/domain/client-contracts/contract-form-sections';
import { contractPageRepeat, isContractLayout } from '../../../core/domain/client-contracts/contract-layout-validation';
import { integerBetween } from '../../../core/domain/client-contracts/contract-shape';
import {
  contractCalculationSourceIds, moveContractField, newContractField, nextContractId, updateContractFields,
} from '../../../core/domain/client-contracts/contract-template-fields';
import { isContractNumberField } from '../../../core/domain/client-contracts/contract-template-validation';
import { mapContractConfigurationForm, mapContractGroupForm } from '../../../core/factories/contract-configuration-form.factory';
import { Platform } from '../../../core/services/platform/platform';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ContractTemplate } from '../../../core/types/contract-template';
import type { ContractField, ContractGroup, ContractTemplateConfiguration } from '../../../core/types/contract-template-configuration';
import { setControlEnabled } from '../../../core/utils/form-controls';
import { ReadError } from '../../common/read-error/read-error';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractAgreementSave } from './contract-agreement-save';
import { ContractConfigurationFacade } from './contract-configuration-facade';
import { contractDependencyLabels, editedContractFormRow, prepareContractFieldEdit } from './contract-configuration-fields';
import { ContractConfigurationLayout } from './contract-configuration-layout';
import { ContractEditorBlock } from './contract-editor-block';
import { ContractFieldEditor } from './contract-field-editor';
import { ContractGeneratedPdf } from './contract-generated-pdf';
import { ContractGroupEditor } from './contract-group-editor';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractSectionEditor } from './contract-section-editor';
import { ContractSectionsController } from './contract-sections-controller';
import { ContractTemplatesFacade } from './contract-templates-facade';
import { ContractValuesForm } from './contract-values-form';

@Component({
  selector: 'app-contract-configuration-editor',
  imports: [
    ResponsiveTableCell, ReadError, ReactiveFormsModule, ButtonModule, DialogModule, SelectModule, TableModule, ItemEditorActions, LoadingOverlay,
    ContractEditorBlock, ContractConfigurationLayout, ContractFieldEditor, ContractGeneratedPdf, ContractGroupEditor, ContractSectionEditor, ContractValuesForm,
  ],
  providers: [ContractConfigurationFacade, ContractAgreementSave, ContractPreparationFacade, ContractSectionsController],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-configuration-editor.html',
})
export class ContractConfigurationEditor {
  readonly template = input.required<ContractTemplate>();
  readonly closed = output<void>();

  protected readonly facade = inject(ContractConfigurationFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();
  private readonly catalog = inject(ContractTemplatesFacade);
  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly familyLabel = computed(() => {
    const revision = this.facade.remote() ?? this.facade.loaded()?.revision;
    return revision ? this.catalog.familiesByKey().get(revision.family)?.label : undefined;
  });
  protected readonly fieldId = signal<string | null>(null);
  private readonly fieldPanel = viewChild.required<ContractEditorBlock>('fieldPanel');
  private readonly fieldBlocks = viewChildren<ContractEditorBlock>('fieldBlock');
  private readonly fieldEditor = viewChild(ContractFieldEditor);
  private readonly groupEditor = viewChild.required(ContractGroupEditor);
  private readonly moveActions = viewChildren(ItemEditorActions);
  protected readonly previewBlock = viewChild<ContractEditorBlock>('previewBlock');
  private readonly layout = viewChild(ContractConfigurationLayout);
  protected readonly sourceId = new FormControl<string | null>(null);
  protected readonly copySource = toSignal(this.sourceId.valueChanges, { initialValue: this.sourceId.value });
  protected readonly limits = CONFIGURATION_LIMITS;
  protected readonly fields = computed(() => this.facade.draft()?.fields ?? []);
  protected readonly fieldsById = computed(() => new Map(this.fields().map((field, position) => [
    field.id, { field, position, label: this.i18n.fieldLabel(field.label) },
  ])));
  protected readonly numberFields = computed(() => {
    const draft = this.facade.draft();
    return draft ? draft.fields.filter((field) => field.id === draft.contractNumberFieldId ||
      isContractNumberField(field, draft.placements)) : [];
  });
  protected readonly dependencies = computed(() => contractDependencyLabels(this.fieldsById(), this.i18n.values()));
  protected readonly calculationSources = computed(() => contractCalculationSourceIds(this.fields()));
  protected readonly optionLabelSources = computed(() => new Set(this.fields().flatMap(({ optionsFrom }) =>
    optionsFrom ? [optionsFrom.labelFieldId] : [])));
  private readonly fieldIndex = computed(() => this.fieldsById().get(this.fieldId() ?? '')?.position ?? -1);
  protected readonly fieldScope = computed(() => contractFieldScope(this.fields(), this.fieldIndex()));
  protected readonly groups = computed(() => this.facade.draft()?.groups ?? []);
  protected readonly partitions = computed(() => partitionContractFields(
    this.fields(), this.groups(), this.facade.sections.confirmed()?.sections ?? [],
  ));
  protected readonly groupsById = computed(() => new Map(this.groups().map((group) => [group.id, group])));
  protected readonly fieldForm = computed(() => {
    this.fields();
    return this.facade.form.controls.fields.controls[this.fieldIndex()];
  });
  protected readonly trackProperty = (_index: number, row: ContractField) => row.id;
  protected readonly sources = computed(() => {
    const revision = this.facade.loaded()?.revision;
    return revision ? this.catalog.templates().filter((row) =>
      row.family === revision.family && row.template_id !== revision.template_id) : [];
  });

  constructor() {
    const platform = inject(Platform);
    effect((onCleanup) => {
      if (!this.facade.dirty()) return;
      onCleanup(platform.onWindow('beforeunload', (event) => {
        event.preventDefault();
        event.returnValue = '';
      }));
    });
    this.facade.form.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof ValueChangeEvent) this.acceptFormEdit(event.source);
    });
    effect(() => setControlEnabled(this.sourceId, this.facade.canWrite() && this.sources().length > 0));
    effect(() => {
      const template = this.template();
      untracked(() => this.afterDiscardDecision(() => {
        if (template === this.template()) this.facade.load(template);
      }));
    });
    effect(() => {
      if (this.facade.sections.review()) untracked(() => this.resetSelection());
    });
  }

  protected toggleProperties(id: string, event?: Event): void {
    event?.preventDefault();
    if (event instanceof KeyboardEvent && event.repeat) return;
    this.fieldId.set(this.fieldId() === id ? null : id);
  }

  protected addField(groupId?: string): void {
    const fields = this.fields();
    if (fields.length >= this.limits.fields) return;
    const groups = this.groups();
    const field = newContractField(fields, groups, groupId);
    const index = groupId === undefined ? fields.length : fields.reduce(
      (end, item, position) => item.groupId === groupId ? position + 1 : end, 0,
    );
    if (!this.updateFields([...fields.slice(0, index), field, ...fields.slice(index)])) return;
    this.fieldId.set(field.id);
    this.revealField(field.id, () => this.fieldEditor()?.focusName());
  }

  protected addGroup(): void {
    const fields = this.fields();
    const groups = this.groups();
    if (fields.length >= this.limits.fields || groups.length >= this.limits.groups) return;
    const group = { id: nextContractId(fields, groups, 'group'), label: '', minRows: 0, maxRows: 1 };
    const field = newContractField(fields, [...groups, group], group.id);
    if (!this.updateFields([...fields, field], [...groups, group])) return;
    this.fieldId.set(field.id);
    this.revealField(field.id, () => this.groupEditor().focusGroup(group.id));
  }

  private acceptFormEdit(source: AbstractControl): void {
    const draft = this.facade.draft();
    if (!draft) return;
    if (!this.facade.canWrite() || source.disabled) {
      this.facade.rollbackFormEdit(draft, source);
      return;
    }
    const { fields, groups, placements, contractNumberFieldId } = this.facade.form.controls;
    if (source === contractNumberFieldId) {
      this.facade.applyFormConfiguration(mapContractConfigurationForm(this.facade.form));
      return;
    }
    const field = editedContractFormRow(fields, source);
    const group = editedContractFormRow(groups, source);
    const placement = editedContractFormRow(placements, source);
    let accepted = false;
    if (field && field === this.fieldForm()) {
      const index = fields.controls.indexOf(field);
      const previous = draft.fields[index];
      const next = prepareContractFieldEdit(field, source, previous, this.fieldScope(), this.groups(),
        this.calculationSources().has(previous.id), this.optionLabelSources().has(previous.id));
      accepted = next ? this.applyField(draft, previous, next) : this.rejectEdit(this.i18n.editor().dependencyConflict);
    } else if (group) {
      accepted = this.changeGroup(draft, mapContractGroupForm(group));
    } else if (placement) {
      accepted = this.layout()?.applyPlacementEdit(placements.controls.indexOf(placement), placement, source) ?? false;
    }
    if (!accepted) this.facade.rollbackFormEdit(draft, source);
  }

  private changeGroup(draft: ContractTemplateConfiguration, group: ContractGroup): boolean {
    if (!integerBetween(group.maxRows, 1, this.limits.rows) || !integerBetween(group.minRows, 0, group.maxRows)) {
      return this.rejectEdit(this.i18n.editor().invalidRowLimits);
    }
    if (draft.placements.some(({ page, row }) =>
      row?.groupId === group.id && !contractPageRepeat(draft.layout, page) && row.index > group.maxRows)) {
      return this.rejectEdit(this.i18n.editor().rowLimitInUse);
    }
    const groups = this.groups().map((item) => item.id === group.id ? group : item);
    if (draft.layout && !isContractLayout(draft.layout, draft.pages, new Map(groups.map((item) => [item.id, item])), draft.placements)) {
      return this.rejectEdit(this.i18n.layout().invalid);
    }
    const updated = this.facade.applyFormConfiguration({ ...draft, groups });
    if (updated) this.layout()?.reconcileDrawing(this.fieldsById(), this.groupsById());
    return updated;
  }

  protected removeGroup(group: ContractGroup): void {
    const draft = this.facade.draft();
    if (!draft || !this.facade.canWrite()) return;
    if (draft.layout?.pages.some(({ repeat }) => repeat?.groupId === group.id)) {
      this.rejectEdit(this.i18n.layout().groupInUse);
      return;
    }
    const copy = this.i18n.editor();
    this.confirmDraftChange(draft, copy.removeGroupConfirm, copy.removeGroup, copy.groupRemovalNotApplied, () =>
      this.updateFields(draft.fields.filter(({ groupId }) => groupId !== group.id), draft.groups?.filter(({ id }) => id !== group.id)));
  }

  private applyField(draft: ContractTemplateConfiguration, previous: ContractField, field: ContractField): boolean {
    if (field === previous) return true;
    const fields = draft.fields.map((item) => item.id === field.id ? field : item);
    if (field.formOnly && !previous.formOnly && draft.placements.some(({ fieldId }) => fieldId === field.id)) {
      const copy = this.i18n.editor();
      this.confirmDraftChange(draft, copy.formOnlyWarning, this.i18n.actions().confirm, copy.formOnlyChangeNotApplied,
        () => this.updateFields(fields), copy.formOnly);
      return false;
    }

    return this.updateFields(fields);
  }

  protected removeOption(fieldId: string, value: string): void {
    if (this.fieldId() !== fieldId) return;
    this.updateFields(this.fields().map((field) => field.id === fieldId
      ? { ...field, options: field.options.filter((option) => option.value !== value) } : field));
  }

  protected removeField(fieldId: string): void {
    const updated = this.fields().filter(({ id }) => id !== fieldId);
    const group = this.groups().find(({ id }) => id === this.fieldsById().get(fieldId)?.field.groupId);
    if (group && !updated.some(({ groupId }) => groupId === group.id)) this.removeGroup(group);
    else this.updateFields(updated);
  }

  protected moveField(fieldId: string, delta: -1 | 1): void {
    const updated = moveContractField(this.fields(), fieldId, delta);
    if (!updated || !this.updateFields(updated)) return;
    this.revealField(fieldId, () => this.moveActions().find((action) => action.itemId() === fieldId)?.focusMoveAction(delta));
  }

  private revealField(id: string, focus: () => void): void {
    this.fieldPanel().reveal(() => {
      const section = this.partitions().find(({ fields }) => fields.some((field) => field.id === id));
      this.fieldBlocks().find((block) => block.key() === section?.key)?.reveal(focus);
    });
  }

  protected saveConfiguration(): void {
    this.fieldEditor()?.defaultTime()?.normalizeActive();
    this.facade.save();
  }

  protected revealPreview(event: MouseEvent): void {
    const panel = this.previewBlock();
    const button = event.currentTarget;
    if (panel?.expanded() && !panel.opening()) return;
    event.preventDefault();
    if (!panel || panel.opening() || !(button instanceof HTMLButtonElement)) return;
    panel.reveal(() => {
      if (panel.expanded() && !panel.opening() && button.isConnected && !button.disabled &&
          this.facade.canPreview() && !this.facade.generation.generating()) {
        button.form?.requestSubmit(button);
      }
    });
  }

  protected copyFromSource(): void {
    const source = this.sourceId.value;
    if (!source || !this.facade.canWrite()) return;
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
    this.afterDiscardDecision(() => {
      this.resetSelection();
      this.sourceId.reset();
      this.catalog.refresh();
      this.facade.load(this.template());
    }, this.i18n.editor().reloadDraft);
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
    this.afterDiscardDecision(() => this.closed.emit());
  }

  private updateFields(fields: ContractField[], groups?: ContractGroup[]): boolean {
    const draft = this.facade.draft();
    if (!draft || !this.facade.canWrite()) return false;
    const updated = updateContractFields(draft, fields, groups);
    if (!updated) return this.rejectEdit(this.i18n.editor().dependencyConflict);
    if (!this.facade.applyFormConfiguration(updated.configuration, updated.retainedIndices)) return false;
    const selected = this.fieldId();
    if (selected !== null && !fields.some(({ id }) => id === selected)) this.fieldId.set(null);
    this.layout()?.remapPlacementSelection(updated.retainedIndices, this.fieldsById(), this.groupsById());
    return true;
  }

  private rejectEdit(summary: string): false {
    this.toast.danger({ summary });
    return false;
  }

  private resetSelection(): void {
    this.fieldId.set(null);
    this.layout()?.reset();
  }

  guardUnsavedChanges(message = this.i18n.editor().discardDraft): Observable<boolean> {
    if (this.facade.pending()) return of(false);
    if (!this.facade.dirty()) return of(true);
    const { discardChanges, cancel } = this.i18n.actions();
    return this.confirm.modalDecision({
      header: discardChanges, message, position: 'top',
      acceptLabel: discardChanges, rejectLabel: cancel, acceptSeverity: 'danger',
    }).pipe(map((accepted) => accepted && !this.facade.pending()), takeUntilDestroyed(this.destroyRef));
  }

  private afterDiscardDecision(action: () => void, message?: string): void {
    this.guardUnsavedChanges(message).pipe(filter(Boolean)).subscribe(action);
  }

  private confirmDraftChange(
    draft: ContractTemplateConfiguration, message: string, label: string, staleMessage: string, apply: () => void, header = label,
  ): void {
    const template = this.template();
    this.confirmAction(message, label, () => {
      if (this.template() === template && this.facade.draft() === draft && this.facade.canWrite()) apply();
      else this.rejectEdit(staleMessage);
    }, { header, acceptSeverity: 'danger' });
  }

  private confirmAction(message: string, acceptLabel: string, action: () => void,
    { header = acceptLabel, acceptSeverity = 'success' }: { header?: string; acceptSeverity?: 'success' | 'danger' } = {},
  ): void {
    this.confirm.modalDecision({
      header, message, acceptLabel, rejectLabel: this.i18n.actions().cancel, acceptSeverity,
    }).pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef)).subscribe(action);
  }
}
