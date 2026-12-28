import { afterNextRender, Component, DestroyRef, effect, inject, untracked, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { filter, map, type Observable, of, switchMap } from 'rxjs';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { Platform } from '../../../core/services/platform/platform';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { setControlEnabled } from '../../../core/utils/form-controls';
import { ReadError } from '../../common/read-error/read-error';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractAgreementActions } from './contract-agreement-actions';
import { ContractGeneratedPdf } from './contract-generated-pdf';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractTemplatesFacade } from './contract-templates-facade';
import { ContractValuesForm } from './contract-values-form';

@Component({
  selector: 'app-contract-preparation',
  imports: [
    ButtonModule, ReactiveFormsModule, ReadError, SelectModule, LoadingOverlay,
    ContractValuesForm, ContractGeneratedPdf, ContractAgreementActions,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-preparation.html',
})
export class ContractPreparation {
  protected readonly facade = inject(ContractPreparationFacade);
  protected readonly catalog = inject(ContractTemplatesFacade);
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly family = new FormControl<string | null>(null);
  private readonly values = viewChild(ContractValuesForm);
  private readonly details = viewChild(ContractAgreementActions);
  private readonly confirm = inject(UiConfirm);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    effect(() => setControlEnabled(this.family, !this.catalog.loading() && !this.facade.contextLocked()));
    this.family.valueChanges.pipe(
      switchMap((family) => this.guardUnsavedChanges().pipe(map((accepted) => ({ family, accepted })))),
      takeUntilDestroyed(),
    ).subscribe(({ family, accepted }) => {
      if (accepted) {
        this.facade.load(family, this.catalog.templates());
      } else {
        const current = this.facade.template();
        if (current.status === 'ready') this.family.setValue(current.snapshot.revision.family, { emitEvent: false });
      }
    });

    effect(() => {
      if (this.facade.editId() || this.catalog.loading() || this.catalog.loadFailed()) return;
      const templates = this.catalog.templates();
      untracked(() => {
        if (!this.family.value || this.facade.contextLocked()) return;
        this.afterDiscard(() => this.facade.load(this.family.value, templates));
      });
    });
    afterNextRender(() => {
      if (!this.facade.editId()) this.catalog.refresh();
    });
    const platform = inject(Platform);
    effect((onCleanup) => {
      if (!this.facade.save.blocksExit() && !this.dirty()) return;
      onCleanup(platform.onWindow('beforeunload', (event) => {
        event.preventDefault();
        event.returnValue = '';
      }));
    });
  }

  guardUnsavedChanges(): Observable<boolean> {
    if (this.facade.save.blocksExit()) return of(false);
    if (!this.dirty()) return of(true);
    const { discardChanges, cancel } = this.i18n.actions();
    return this.confirm.modalDecision({
      header: discardChanges, position: 'top', message: this.i18n.preparation().discardDraft,
      acceptLabel: discardChanges, rejectLabel: cancel, acceptSeverity: 'danger',
    }).pipe(map((accepted) => accepted && !this.facade.save.blocksExit()), takeUntilDestroyed(this.destroyRef));
  }

  protected cancelEdit(): void {
    this.afterDiscard(() => this.facade.reset());
  }

  protected reload(): void {
    this.afterDiscard(() => this.facade.reload());
  }

  private afterDiscard(action: () => void): void {
    this.guardUnsavedChanges().pipe(filter(Boolean)).subscribe(action);
  }

  private dirty(): boolean {
    return this.facade.save.state().status !== 'saved' && (!!this.values()?.dirty() || !!this.details()?.dirty());
  }
}
