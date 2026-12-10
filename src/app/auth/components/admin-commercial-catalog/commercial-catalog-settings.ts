import { Component, computed, DestroyRef, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map, type Observable, of } from 'rxjs';

import { ButtonModule } from 'primeng/button';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import {
  createCatalogSettlementPartiesForm, mapCatalogSettlementPartiesForm,
} from '../../../core/factories/commercial-catalog/catalog-settlement-party-form';
import { Platform } from '../../../core/services/platform/platform';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { CatalogIssue, CatalogState } from '../../../core/types/commercial-catalog';
import { CatalogSettlementParties } from './catalog-settlement-parties';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

type CatalogSettingsEdit = {
  snapshot: CatalogState;
  form: FormGroup<{ settlementParties: ReturnType<typeof createCatalogSettlementPartiesForm> }>;
};

@Component({
  selector: 'app-commercial-catalog-settings',
  imports: [ReactiveFormsModule, RouterLink, ButtonModule, LoadingOverlay, CatalogSettlementParties],
  templateUrl: './commercial-catalog-settings.html',
})
export class CommercialCatalogSettings {
  private readonly facade = inject(CommercialCatalogFacade);
  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly area: unknown = inject(ActivatedRoute).snapshot.data['area'];
  protected readonly state = this.facade.state;
  protected readonly saving = this.facade.saving;
  protected readonly issue = signal<CatalogIssue | null>(null);
  private readonly savedSnapshot = computed(() => {
    const read = this.state();
    return read.status === 'ready' ? read.value : null;
  });
  protected readonly editor = linkedSignal<CatalogState | null, CatalogSettingsEdit | null>({
    source: this.savedSnapshot,
    computation: (snapshot, previous) => previous?.value?.form.dirty ? previous.value : this.createEditor(snapshot),
  });

  constructor() {
    if (this.area !== 'settlement-parties') return;

    this.destroyRef.onDestroy(inject(Platform).onWindow('beforeunload', (event) => {
      if (!this.saving() && !this.editor()?.form.dirty) return;
      event.preventDefault();
      event.returnValue = '';
    }));
  }

  canDeactivate(): Observable<boolean> {
    if (this.saving()) return of(false);
    if (!this.editor()?.form.dirty) return of(true);

    const copy = this.i18n.copy().settingsEditor;
    return this.confirm.modalDecision({
      header: copy.discardTitle,
      message: copy.discardMessage,
      acceptLabel: copy.discard,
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
    if (!current || current.form.pristine || this.saving() || this.issue()?.kind === 'conflict') return;

    const { form, snapshot } = current;
    form.markAllAsTouched();
    if (form.invalid) return;

    const entries = mapCatalogSettlementPartiesForm(form.controls.settlementParties);
    this.issue.set(null);
    form.disable();
    this.facade.save(snapshot.draftRevision, { kind: 'settlementParties', entries }).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((issue) => {
      if (issue) {
        this.issue.set(issue);
        form.enable();
        this.toast.danger({ summary: this.errorMessage(issue), detail: issue.detail });
        return;
      }

      this.editor.set(this.createEditor(this.savedSnapshot()));
      this.toast.success({ summary: this.i18n.copy().saved });
    });
  }

  protected errorMessage(issue: CatalogIssue): string {
    const copy = this.i18n.copy();
    if (issue.kind === 'relations') return copy.settlementParties.inUse;
    return issue.kind === 'conflict' ? copy.settingsEditor.conflict : copy.errors[issue.kind];
  }

  private createEditor(snapshot: CatalogState | null): CatalogSettingsEdit | null {
    if (!snapshot || this.area !== 'settlement-parties') return null;

    return {
      snapshot,
      form: new FormGroup({
        settlementParties: createCatalogSettlementPartiesForm(snapshot.draft.settlementParties),
      }),
    };
  }
}
