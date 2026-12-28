import { Component, computed, DestroyRef, inject, linkedSignal, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, map, type Observable, of, switchMap } from 'rxjs';

import { ButtonModule } from 'primeng/button';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import {
  type CatalogDescriptionDefinitionsForm, createCatalogDescriptionDefinitionsForm,
  hasCatalogDescriptionDefinitionChanges, mapCatalogDescriptionDefinitionsForm, syncCatalogDescriptionDefinitionForm,
} from '../../../core/factories/commercial-catalog/catalog-description-definition-form';
import {
  type CatalogLogisticsPoliciesForm, createCatalogLogisticsPoliciesForm, hasCatalogLogisticsPolicyChanges,
  mapCatalogLogisticsPoliciesForm, syncCatalogLogisticsPolicyForm,
} from '../../../core/factories/commercial-catalog/catalog-logistics-policy-form';
import {
  type CatalogServicePresetsForm, createCatalogServicePresetsForm, mapCatalogServicePresetsForm, syncCatalogServicePresetForm,
} from '../../../core/factories/commercial-catalog/catalog-service-preset-form';
import {
  createCatalogSettlementPartiesForm, mapCatalogSettlementPartiesForm,
} from '../../../core/factories/commercial-catalog/catalog-settlement-party-form';
import { Platform } from '../../../core/services/platform/platform';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import { CATALOG_SERVICE_PRESET_KINDS, type CatalogServicePresetKind } from '../../../core/types/catalog-service-parameters';
import type { CatalogChange, CatalogIssue, CatalogState } from '../../../core/types/commercial-catalog';
import { CatalogDescriptionDefinitions } from './catalog-description-definitions';
import { CatalogLogisticsPolicies } from './catalog-logistics-policies';
import { CatalogMealAllowance } from './catalog-meal-allowance';
import { CatalogServicePresets } from './catalog-service-presets';
import { CatalogSettlementParties } from './catalog-settlement-parties';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

type CatalogSettingsEdit = { snapshot: CatalogState } & (
  | { kind: 'settlement-parties'; form: FormGroup<{ settlementParties: ReturnType<typeof createCatalogSettlementPartiesForm> }> }
  | { kind: 'description-definitions'; form: FormGroup<{ definitions: CatalogDescriptionDefinitionsForm }> }
  | { kind: 'logistics-policies'; form: FormGroup<{ policies: CatalogLogisticsPoliciesForm }> }
  | { kind: CatalogServicePresetKind; form: FormGroup<{ presets: CatalogServicePresetsForm }> }
);

@Component({
  selector: 'app-commercial-catalog-settings',
  imports: [
    ReactiveFormsModule, RouterLink, ButtonModule, LoadingOverlay,
    CatalogSettlementParties, CatalogServicePresets, CatalogDescriptionDefinitions, CatalogLogisticsPolicies, CatalogMealAllowance,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-catalog-settings.html',
})
export class CommercialCatalogSettings {
  private readonly facade = inject(CommercialCatalogFacade);
  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly definitionsEditor = viewChild(CatalogDescriptionDefinitions);
  private readonly policiesEditor = viewChild(CatalogLogisticsPolicies);
  private readonly presetsEditor = viewChild(CatalogServicePresets);

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly groups = computed(() => {
    const copy = this.i18n.copy();
    return [
      {
        id: 'catalog-settings-prices', label: copy.pricesAndSettlements,
        entries: [
          { area: 'settlement-parties', item: copy.settlementParties },
          { area: 'logistics-policies', item: copy.logisticsPolicies },
        ],
      },
      {
        id: 'catalog-service-standards', label: copy.serviceParameters.standards,
        entries: CATALOG_SERVICE_PRESET_KINDS.map((area) => ({ area, item: copy.serviceParameters.presets[area] })),
      },
      {
        id: 'catalog-product-content', label: copy.productContent,
        entries: [{ area: 'description-definitions', item: copy.descriptionDefinitions }],
      },
    ];
  });
  protected readonly area = this.getArea(inject(ActivatedRoute).snapshot.data['area']);
  protected readonly state = this.facade.state;
  protected readonly saving = this.facade.saving;
  protected readonly issue = signal<CatalogIssue | null>(null);
  protected readonly dictionaryEditor = this.area === 'description-definitions' || this.area === 'logistics-policies';
  protected readonly issueDetail = computed(() => this.dictionaryEditor ? undefined : this.issue()?.detail);
  private readonly savedSnapshot = computed(() => {
    const read = this.state();
    return read.status === 'ready' ? read.value : null;
  });
  protected readonly editor = linkedSignal<CatalogState | null, CatalogSettingsEdit | null>({
    source: this.savedSnapshot,
    computation: (snapshot, previous) => previous?.value && this.hasChanges(previous.value)
      ? previous.value : this.createEditor(snapshot),
  });
  private readonly formEvents = toSignal(toObservable(this.editor).pipe(switchMap((current) => current?.form.events ?? EMPTY)));
  protected readonly hasUnsavedChanges = computed(() => {
    this.formEvents();
    const current = this.editor();
    return !!current && this.hasChanges(current);
  });

  constructor() {
    if (this.area === 'overview') return;

    this.destroyRef.onDestroy(inject(Platform).onWindow('beforeunload', (event) => {
      if (!this.saving() && !this.hasUnsavedChanges()) return;
      event.preventDefault();
      event.returnValue = '';
    }));
  }

  canDeactivate(): Observable<boolean> {
    if (this.saving()) return of(false);
    if (!this.hasUnsavedChanges()) return of(true);

    const copy = this.i18n.copy().settingsEditor;
    return this.confirm.modalDecision({
      header: copy.discardTitle,
      message: copy.discardMessage,
      acceptLabel: this.i18n.actions().discardChanges,
      rejectLabel: this.i18n.actions().cancel,
      acceptSeverity: 'danger',
    }).pipe(map((accepted) => accepted && !this.saving()));
  }

  protected load(): void {
    if (this.state().status === 'loading') return;

    this.canDeactivate().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((accepted) => {
      if (!accepted) return;

      this.editor.set(null);
      this.issue.set(null);
      this.facade.load();
    });
  }

  protected save(): void {
    const current = this.editor();
    if (!current || !this.hasUnsavedChanges() || this.saving() || this.issue()?.kind === 'conflict') return;

    const { form, snapshot } = current;
    form.markAllAsTouched();
    if (form.invalid) {
      this.definitionsEditor()?.revealInvalidDefinition();
      this.presetsEditor()?.revealInvalidPreset();
      this.policiesEditor()?.revealInvalidPolicy();
      return;
    }

    this.issue.set(null);
    let change: CatalogChange;
    try {
      change = this.mapEditor(current);
    } catch {
      form.setErrors({ catalogMapping: true });
      this.toast.danger({ summary: this.i18n.copy().validation.invalid });
      return;
    }

    form.disable();
    this.facade.save(snapshot.draftRevision, change).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((issue) => {
      if (issue) {
        this.issue.set(issue);
        form.enable();
        if (current.kind === 'description-definitions') {
          current.form.controls.definitions.controls.forEach(syncCatalogDescriptionDefinitionForm);
        } else if (current.kind === 'logistics-policies') {
          const saved = new Set(snapshot.draft.logisticsPolicies.map(({ id }) => id));
          current.form.controls.policies.controls.forEach((policy) =>
            syncCatalogLogisticsPolicyForm(policy, saved.has(policy.controls.id.value)));
        } else if (current.kind !== 'settlement-parties') {
          current.form.controls.presets.controls.forEach(syncCatalogServicePresetForm);
        }
        this.toast.danger({ summary: this.errorMessage(issue), detail: this.issueDetail() });
        return;
      }

      this.editor.set(this.createEditor(this.savedSnapshot()));
      this.toast.success({ summary: this.i18n.copy().saved });
    });
  }

  protected errorMessage(issue: CatalogIssue): string {
    const copy = this.i18n.copy();
    if (this.area === 'logistics-policies' && (issue.kind === 'invalid' || issue.kind === 'relations')) {
      return copy.logisticsPolicies[issue.kind];
    }
    if (this.area === 'description-definitions' && issue.kind === 'invalid') return copy.descriptionDefinitions.invalid;
    if (issue.kind === 'relations') {
      if (this.area === 'description-definitions') return copy.descriptionDefinitions.inUse;
      return this.area === 'settlement-parties' ? copy.settlementParties.inUse : copy.serviceParameters.inUse;
    }
    return issue.kind === 'conflict' ? copy.settingsEditor.conflict : copy.errors[issue.kind];
  }

  private hasChanges(current: CatalogSettingsEdit): boolean {
    if (current.kind === 'logistics-policies') {
      return !current.form.valid || hasCatalogLogisticsPolicyChanges(current.form.controls.policies, current.snapshot.draft);
    }
    if (current.form.pristine) return false;
    if (current.kind !== 'description-definitions' || current.form.invalid) return true;
    return hasCatalogDescriptionDefinitionChanges(current.form.controls.definitions, current.snapshot.draft.descriptionDefinitions);
  }

  private mapEditor(current: CatalogSettingsEdit): CatalogChange {
    switch (current.kind) {
      case 'settlement-parties':
        return { kind: 'settlementParties', entries: mapCatalogSettlementPartiesForm(current.form.controls.settlementParties) };
      case 'logistics-policies':
        return mapCatalogLogisticsPoliciesForm(current.form.controls.policies, current.snapshot.draft);
      case 'description-definitions':
        return { kind: 'descriptionDefinitions', entries: mapCatalogDescriptionDefinitionsForm(current.form.controls.definitions) };
      default:
        return { kind: 'servicePresets', entries: mapCatalogServicePresetsForm(current.form.controls.presets) };
    }
  }

  private createEditor(snapshot: CatalogState | null): CatalogSettingsEdit | null {
    const kind = this.area;
    if (!snapshot || kind === 'overview') return null;
    if (kind === 'logistics-policies') {
      return { kind, snapshot, form: new FormGroup({ policies: createCatalogLogisticsPoliciesForm(snapshot.draft) }) };
    }
    if (kind === 'description-definitions') {
      return {
        kind,
        snapshot,
        form: new FormGroup({
          definitions: createCatalogDescriptionDefinitionsForm(snapshot.draft.descriptionDefinitions),
        }),
      };
    }
    if (kind === 'settlement-parties') {
      return {
        kind,
        snapshot,
        form: new FormGroup({
          settlementParties: createCatalogSettlementPartiesForm(snapshot.draft.settlementParties),
        }),
      };
    }

    return {
      kind,
      snapshot,
      form: new FormGroup({
        presets: createCatalogServicePresetsForm(kind, snapshot.draft.servicePresets),
      }),
    };
  }

  private getArea(area: unknown): 'overview' | CatalogSettingsEdit['kind'] {
    if (area === 'overview' || area === 'settlement-parties' || area === 'description-definitions' ||
      area === 'logistics-policies') return area;
    const kind = CATALOG_SERVICE_PRESET_KINDS.find((presetKind) => presetKind === area);
    if (!kind) throw new TypeError('Unknown catalog settings area.');
    return kind;
  }
}
