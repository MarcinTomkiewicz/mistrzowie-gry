import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, inject, Injector, input, linkedSignal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { type FormControl, ReactiveFormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { switchMap } from 'rxjs';

import { STATUS_BADGE_CLASS } from '../../../core/configs/badge-class.config';
import { hasActiveCatalogDescriptionReference } from '../../../core/domain/commercial-catalog/catalog-descriptions';
import {
  type CatalogDescriptionDefinitionForm, type CatalogDescriptionDefinitionsForm, type CatalogDescriptionRequirementForm,
  catalogDescriptionScopes, createCatalogDescriptionDefinitionForm,
  createCatalogDescriptionRequirementForm, syncCatalogDescriptionDefinitionForm,
} from '../../../core/factories/commercial-catalog/catalog-description-definition-form';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import {
  CATALOG_DESCRIPTION_REQUIREMENT_KINDS, CATALOG_MAX_INTEGER, type CatalogDescriptionRequirement, type CatalogDocument,
} from '../../../core/types/commercial-catalog';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { CatalogDescriptionRequirementFields } from './catalog-description-requirement-fields';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-description-definitions',
  imports: [
    ReactiveFormsModule, ButtonModule, InputTextModule, TableModule,
    ResponsiveTableCell, CatalogDescriptionRequirementFields,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-description-definitions.html',
})
export class CatalogDescriptionDefinitions {
  readonly definitions = input.required<CatalogDescriptionDefinitionsForm>();
  readonly draft = input.required<Readonly<CatalogDocument>>();

  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly definitionEvents = toSignal(toObservable(this.definitions).pipe(switchMap((form) => form.events)));

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly badgeClass = STATUS_BADGE_CLASS;
  protected readonly kinds = CATALOG_DESCRIPTION_REQUIREMENT_KINDS;
  protected readonly savedIds = computed(() => new Set(this.draft().descriptionDefinitions.map(({ id }) => id)));
  protected readonly expanded = linkedSignal<CatalogDescriptionDefinitionsForm, string | null>({
    source: this.definitions,
    computation: () => null,
  });
  protected readonly expandedRowKeys = computed<Record<string, boolean>>(() => {
    const id = this.expanded();
    return id === null ? {} : { [id]: true };
  });
  protected readonly rows = computed(() => {
    this.definitionEvents();
    const definitions = this.definitions();
    return definitions.controls.map((entry, index) => ({
      id: entry.controls.id.value,
      entry,
      scopeCount: catalogDescriptionScopes(entry.controls.requirements).count,
      duplicateName: definitions.getError('duplicateDefinitionName') === index,
    })).sort((a, b) => a.entry.controls.position.value - b.entry.controls.position.value || a.id.localeCompare(b.id));
  });
  protected readonly trackRow = (_index: number, row: { id: string }) => row.id;

  revealInvalidDefinition(): void {
    const row = this.rows().find(({ entry, duplicateName }) => entry.invalid || duplicateName);
    if (!row) return;

    const { name, requirements } = row.entry.controls;
    this.expanded.set(row.id);
    const duplicate = requirements.getError('duplicateRequirement');
    if (name.invalid || row.duplicateName) {
      this.focus(row.id, 'name');
      return;
    }

    for (const [index, requirement] of requirements.controls.entries()) {
      if (requirement.valid && index !== duplicate) continue;
      const field = requirement.controls.targets.invalid || index === duplicate ? 'target' : 'required';
      this.focus(row.id, `${index}-${field}`);
      return;
    }
  }

  protected controlId(id: string): string {
    return 'catalog-description-definition-' + id;
  }

  protected nameError(name: FormControl<string>, duplicate: boolean): string | null {
    if (name.touched && name.invalid) return this.i18n.copy().validation.invalidName;
    return duplicate ? this.i18n.copy().descriptionDefinitions.duplicateName : null;
  }

  protected add(): void {
    const definitions = this.definitions();
    if (definitions.disabled) return;
    const last = definitions.controls.reduce((max, entry) => Math.max(max, entry.controls.position.value), -1);
    const entry = createCatalogDescriptionDefinitionForm(Math.min(last + 1, CATALOG_MAX_INTEGER));
    definitions.push(entry);
    definitions.markAsDirty();
    this.expanded.set(entry.controls.id.value);
    this.focus(entry.controls.id.value, 'name');
  }

  protected addRequirement(entry: CatalogDescriptionDefinitionForm, kind: CatalogDescriptionRequirement['kind']): void {
    const requirements = entry.controls.requirements;
    if (requirements.disabled) return;
    requirements.push(createCatalogDescriptionRequirementForm(kind));
    requirements.markAsDirty();
    this.focus(entry.controls.id.value, `${requirements.length - 1}-target`);
  }

  protected removeRequirement(entry: CatalogDescriptionDefinitionForm, rule: CatalogDescriptionRequirementForm): void {
    const requirements = entry.controls.requirements;
    const index = requirements.controls.indexOf(rule);
    if (requirements.disabled || index < 0) return;
    requirements.removeAt(index);
    requirements.markAsDirty();
    this.focus(entry.controls.id.value, rule.controls.kind.value + '-add');
  }

  protected withdraw(entry: CatalogDescriptionDefinitionForm): void {
    const definitions = this.definitions();
    const index = definitions.controls.indexOf(entry);
    const { id, name, archived } = entry.controls;
    if (index < 0 || definitions.disabled || archived.value) return;

    if (!this.savedIds().has(id.value)) {
      this.collapse(id.value);
      definitions.removeAt(index);
      definitions.markAsDirty();
      return;
    }

    if (name.invalid) return;
    const copy = this.i18n.copy().descriptionDefinitions;
    if (hasActiveCatalogDescriptionReference(this.draft(), id.value)) {
      this.toast.danger({ summary: copy.inUse });
      return;
    }

    const actions = this.i18n.actions();
    this.confirm.modalDecision({
      header: actions.archive,
      message: copy.archiveConfirm.replace('{{name}}', () => name.value.trim()),
      acceptLabel: actions.archive,
      rejectLabel: actions.cancel,
      acceptSeverity: 'danger',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((accepted) => {
      if (!accepted || this.definitions() !== definitions || definitions.disabled || name.invalid) return;
      this.collapse(id.value);
      entry.controls.requirements.clear();
      archived.setValue(true);
      archived.markAsDirty();
      syncCatalogDescriptionDefinitionForm(entry);
    });
  }

  protected collapse(id: string): void {
    if (this.expanded() === id) this.expanded.set(null);
  }

  private focus(id: string, field: string): void {
    afterNextRender(() => this.document.getElementById(this.controlId(id) + '-' + field)?.focus(), { injector: this.injector });
  }
}
