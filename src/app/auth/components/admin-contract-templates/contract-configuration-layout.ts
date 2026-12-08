import { Component, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { type AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { map } from 'rxjs';

import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { PdfViewerDialog } from '../../../common/pdf-viewer-dialog/pdf-viewer-dialog';
import { CONFIGURATION_LIMITS } from '../../../core/configs/client-contracts.config';
import { PDF_MIME_TYPE } from '../../../core/configs/pdf-upload.config';
import { contractConditionFields, initialContractCondition } from '../../../core/domain/client-contracts/contract-field-scope';
import { contractPageRepeat } from '../../../core/domain/client-contracts/contract-layout-validation';
import { isContractCondition } from '../../../core/domain/client-contracts/contract-expression';
import { findContractOption } from '../../../core/domain/client-contracts/contract-scalar';
import { integerBetween } from '../../../core/domain/client-contracts/contract-shape';
import { isContractConfiguration, matchesPlacementField } from '../../../core/domain/client-contracts/contract-template-validation';
import { mapContractPlacementForm, type ContractPlacementForm } from '../../../core/factories/contract-configuration-form.factory';
import { withContractLayout } from '../../../core/factories/contract-pagination-form.factory';
import type { IPdfPreview } from '../../../core/interfaces/i-pdf';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { GeometryChange } from '../../../core/types/contract-pdf';
import { setControlEnabled } from '../../../core/utils/form-controls';
import type { ContractGroup, ContractLayout, ContractPlacement, ContractTemplateConfiguration } from '../../../core/types/contract-template-configuration';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractConfigurationFacade } from './contract-configuration-facade';
import {
  collapseContractProperties, contractPlacementRows, type ContractFieldIndex,
} from './contract-configuration-fields';
import { ContractPaginationEditor } from './contract-pagination-editor';
import { ContractPlacementOverlay } from './contract-placement-overlay';
import { ContractPlacementProperties } from './contract-placement-properties';

@Component({
  selector: 'app-contract-configuration-layout',
  imports: [ReactiveFormsModule, ButtonModule, InputNumberModule, SelectModule, TableModule, ResponsiveTableCell,
    PdfViewerDialog, ContractPaginationEditor, ContractPlacementOverlay, ContractPlacementProperties],
  templateUrl: './contract-configuration-layout.html',
})
export class ContractConfigurationLayout {
  readonly fieldsById = input.required<ContractFieldIndex>();
  readonly groupsById = input.required<ReadonlyMap<string, ContractGroup>>();
  protected readonly facade = inject(ContractConfigurationFacade);
  private readonly toast = inject(UiToast);
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly collapseProperties = collapseContractProperties;
  protected readonly editable = this.facade.canWrite;
  protected readonly editingPagination = signal<ContractTemplateConfiguration | null>(null);
  private readonly mappableFields = computed(() => new Map([...this.fieldsById()].filter(([, { field }]) => !field.formOnly)));
  protected readonly fieldOptions = computed(() => Array.from(this.mappableFields(), ([id, { field, label }]) => ({ id, field, label }))
    .filter(({ field }) => !field.groupId || !this.drawRepeat() || field.groupId === this.drawRepeat()?.groupId));
  protected readonly drawingForm = new FormGroup({
    fieldId: new FormControl<string | null>(null),
    option: new FormControl<string | null>(null),
    groupId: new FormControl<string | null>(null),
    row: new FormControl<number | null>(null),
  });
  private readonly drawing = toSignal(this.drawingForm.valueChanges.pipe(map(() => this.drawingForm.getRawValue())), {
    initialValue: this.drawingForm.getRawValue(),
  });
  protected readonly drawMode = signal(true);
  protected readonly pdfPlacementIndex = signal<number | null>(null);
  protected readonly placementIndex = signal<number | null>(null);
  protected readonly layoutInitialPage = signal<number | null>(null);
  protected readonly layoutPreview = signal<IPdfPreview | null>(null);
  protected readonly drawField = computed(() => this.mappableFields().get(this.drawing().fieldId ?? '')?.field);
  private readonly viewer = viewChild(PdfViewerDialog);
  private readonly drawingPage = computed(() => {
    const viewer = this.viewer();
    const placement = this.facade.draft()?.placements[this.pdfPlacementIndex() ?? -1];
    return viewer?.document() ? viewer.pageNumber() : this.layoutInitialPage() ?? placement?.page ?? 1;
  });
  protected readonly drawRepeat = computed(() => contractPageRepeat(this.facade.draft()?.layout, this.drawingPage()));
  protected readonly drawGroups = computed(() => {
    const repeat = this.drawRepeat();
    return [...this.groupsById().values()].filter(({ id }) => !repeat || id === repeat.groupId);
  });
  protected readonly drawGroup = computed(() => this.groupsById().get(this.drawField()?.groupId ?? this.drawing().groupId ?? ''));
  protected readonly drawRowLimit = computed(() => this.drawRepeat()?.capacity ?? this.drawGroup()?.maxRows ?? 0);
  protected readonly placementRows = computed(() => contractPlacementRows(
    this.facade.draft()?.placements ?? [], this.fieldsById(), this.i18n.values().notProvided,
  ));
  protected readonly hasPlacementOptions = computed(() => this.placementRows().some(({ optionLabel }) => !!optionLabel));
  protected readonly hasPlacementRows = computed(() => this.placementRows().some(({ rowIndex }) => rowIndex !== undefined));
  protected readonly trackProperty = (_index: number, row: { index: number }) => row.index;
  protected readonly placement = computed(() => this.facade.draft()?.placements[this.placementIndex() ?? -1]);
  protected readonly placementField = computed(() => this.fieldsById().get(this.placement()?.fieldId ?? '')?.field);
  protected readonly placementGroup = computed(() => this.groupsById().get(this.placement()?.row?.groupId ?? ''));
  protected readonly placementRepeat = computed(() => this.pageRepeat(this.placement()?.page ?? 0));
  private readonly placementScope = computed(() => new Map(
    [...this.fieldsById()].flatMap(([id, { field }]) =>
      field.groupId === undefined || field.groupId === this.placement()?.row?.groupId ? [[id, field] as const] : []),
  ));
  protected readonly placementConditionFields = computed(() => contractConditionFields(this.placementScope()));
  protected readonly placementForm = computed(() => this.placement()
    ? this.facade.form.controls.placements.controls[this.placementIndex() ?? -1] : undefined);
  protected readonly canDraw = computed(() => {
    const row = this.drawing().row;
    const group = this.drawGroup();
    return this.editable() && this.drawMode() && !!this.drawField() &&
      (group ? (!this.drawRepeat() || this.drawRepeat()?.groupId === group.id) && integerBetween(row, 1, this.drawRowLimit()) :
        !this.drawing().groupId && !this.drawField()?.groupId) &&
      (this.facade.draft()?.placements.length ?? 0) < CONFIGURATION_LIMITS.placements;
  });

  constructor() {
    const { fieldId, groupId, option, row } = this.drawingForm.controls;
    fieldId.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      const field = this.mappableFields().get(id ?? '')?.field;
      groupId.reset(null, { emitEvent: false, onlySelf: true });
      option.reset(null, { emitEvent: false, onlySelf: true });
      row.reset(field?.groupId ? 1 : null, { emitEvent: false, onlySelf: true });
    });
    groupId.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      row.reset(id ? 1 : null, { emitEvent: false, onlySelf: true });
    });
    effect(() => {
      const editable = this.editable();
      const field = this.drawField();
      setControlEnabled(fieldId, editable);
      setControlEnabled(groupId, editable && !!field && !field.groupId && this.drawGroups().length > 0);
      setControlEnabled(option, editable && field?.kind === 'select' && !field.optionsFrom);
      setControlEnabled(row, editable && !!this.drawGroup());
    });
    effect(() => {
      const field = this.drawField();
      const scope = field?.groupId ?? this.drawing().groupId;
      const repeat = this.drawRepeat();
      if (scope && repeat && scope !== repeat.groupId) this.drawingForm.reset();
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

  protected toggleProperties(index: number, event?: Event): void {
    event?.preventDefault();
    if (event instanceof KeyboardEvent && event.repeat) return;
    this.placementIndex.set(this.placementIndex() === index ? null : index);
  }

  reset(): void {
    this.placementIndex.set(null);
    this.pdfPlacementIndex.set(null);
    this.layoutInitialPage.set(null);
    this.editingPagination.set(null);
    this.drawingForm.reset();
  }

  remapPlacementSelection(retainedIndices: readonly number[], fields = this.fieldsById(), groups = this.groupsById()): void {
    for (const selection of [this.placementIndex, this.pdfPlacementIndex]) {
      const current = selection();
      const position = current === null ? -1 : retainedIndices.indexOf(current);
      selection.set(position < 0 ? null : position);
    }
    this.reconcileDrawing(fields, groups);
  }

  reconcileDrawing(fields: ContractFieldIndex, groups: ReadonlyMap<string, ContractGroup>): void {
    const { fieldId, groupId, option, row } = this.drawingForm.getRawValue();
    if (fieldId === null) return;
    const field = fields.get(fieldId)?.field;
    const activeGroup = field?.groupId ?? groupId;
    const group = activeGroup === null ? undefined : groups.get(activeGroup);
    const repeat = this.drawRepeat();
    if (!field || field.formOnly || (activeGroup !== null && (!group || (repeat && repeat.groupId !== activeGroup)))) {
      this.drawingForm.reset();
      return;
    }
    const controls = this.drawingForm.controls;
    if (option !== null && !findContractOption(field, option)) controls.option.reset();
    if (row !== null && (!group || !integerBetween(row, 1, repeat?.capacity ?? group.maxRows))) controls.row.reset();
  }

  protected pageRepeat(page: number) {
    return contractPageRepeat(this.facade.draft()?.layout, page);
  }

  protected savePagination(layout: ContractLayout | undefined): void {
    const original = this.editingPagination();
    if (!original || !this.editable() || this.facade.draft() !== original) {
      this.toast.danger({ summary: this.i18n.layout().contextChanged });
      return;
    }
    const candidate = withContractLayout(original, layout);
    if (!isContractConfiguration(candidate) || !this.facade.applyFormConfiguration(candidate)) {
      this.toast.danger({ summary: this.i18n.layout().invalid });
      return;
    }
    this.reconcileDrawing(this.fieldsById(), this.groupsById());
    this.editingPagination.set(null);
  }

  protected openLayout(): void {
    const index = this.placementIndex() ?? this.pdfPlacementIndex();
    const placement = index === null ? undefined : this.facade.draft()?.placements[index];
    this.pdfPlacementIndex.set(index);
    this.layoutInitialPage.set(placement?.page ?? 1);
  }


  protected geometry(change: GeometryChange): void {
    const draft = this.facade.draft();
    if (!draft || !this.editable()) return;
    if (change.index !== null) {
      const current = draft.placements[change.index];
      if (current && !this.replacePlacement(change.index, { ...current, ...change.area })) {
        this.toast.danger({ summary: this.i18n.layout().invalidPlacement });
      }
      return;
    }
    const field = this.drawField();
    if (!field || !this.canDraw()) return;
    const group = this.drawGroup();
    const index = this.drawing().row;
    const row = group && index !== null ? { groupId: group.id, index } : undefined;
    const base = { ...change.area, fieldId: field.id, page: change.page, ...(row ? { row } : {}) };
    const option = this.drawing().option;
    const placement: ContractPlacement = field.kind === 'checkbox' || (field.kind === 'select' && option !== null)
      ? { ...base, kind: 'checkbox', optionValue: field.kind === 'checkbox' ? null : option }
      : { ...base, kind: 'text', multiline: field.kind === 'multiline', font: { family: 'regular', sizePt: 11, minSizePt: 8 } };
    const candidate = { ...draft, placements: [...draft.placements, placement] };
    if (draft.layout && !isContractConfiguration(candidate)) {
      this.toast.danger({ summary: this.i18n.layout().invalidPlacement });
      return;
    }
    if (this.facade.applyFormConfiguration(candidate)) {
      this.pdfPlacementIndex.set(draft.placements.length);
    }
  }

  protected removePlacement(): void {
    const index = this.placementIndex();
    const draft = this.facade.draft();
    if (!draft || index === null || !this.editable()) return;
    const retained = [...draft.placements.keys()].filter((position) => position !== index);
    if (this.facade.applyFormConfiguration({ ...draft, placements: retained.map((position) => draft.placements[position]) }, retained)) {
      this.remapPlacementSelection(retained);
    }
  }

  applyPlacementEdit(index: number, form: ContractPlacementForm, source: AbstractControl): boolean {
    if (form !== this.placementForm() || !this.editable()) return false;
    const { rowIndex, fontSize, minFontSize, option, kind, conditionField, conditionValue } = form.controls;
    const placement = mapContractPlacementForm(form);
    if (source === conditionField && conditionField.value !== null) {
      const field = this.placementScope().get(conditionField.value);
      const condition = field && initialContractCondition(field);
      if (!condition) return this.rejectPlacementEdit(false);
      placement.visibleWhen = condition;
    }
    const invalid = (source === rowIndex && rowIndex.value === null) ||
      (kind.value === 'text' && (fontSize.value === null || minFontSize.value === null)) ||
      (source === option && option.value === null) ||
      (source === conditionValue && !placement.visibleWhen) ||
      (placement.visibleWhen !== undefined && !isContractCondition(placement.visibleWhen, this.placementScope()));
    if (!invalid && this.replacePlacement(index, placement)) return true;
    return this.rejectPlacementEdit(source === rowIndex);
  }

  private rejectPlacementEdit(row: boolean): false {
    const summary = row ? (this.placementRepeat() ? this.i18n.layout().invalidSlot : this.i18n.editor().invalidRowIndex) :
      this.i18n.form().invalid;
    this.toast.danger({ summary });
    return false;
  }

  private replacePlacement(index: number, position: ContractPlacement): boolean {
    const draft = this.facade.draft();
    const current = draft?.placements[index];
    if (!draft || !current || !this.editable()) return false;
    if (current.fieldId !== position.fieldId) return false;
    const field = draft.fields.find(({ id }) => id === position.fieldId);
    if (!field || !matchesPlacementField(field, position.kind, position.kind === 'checkbox' ? position.optionValue : null) ||
        (field.kind === 'multiline' && position.kind === 'text' && !position.multiline)) return false;
    if (position.row) {
      const group = draft.groups?.find(({ id }) => id === position.row?.groupId);
      const repeat = this.pageRepeat(position.page);
      if (!group || !integerBetween(position.row.index, 1, repeat?.capacity ?? group.maxRows)) return false;
    }
    const candidate = { ...draft, placements: draft.placements.map((placement, i) => i === index ? position : placement) };
    return position === current || ((!draft.layout || isContractConfiguration(candidate)) && this.facade.applyFormConfiguration(candidate));
  }
}
