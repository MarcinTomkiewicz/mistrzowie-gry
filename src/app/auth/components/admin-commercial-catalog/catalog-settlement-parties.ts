import { ChangeDetectorRef, Component, computed, DestroyRef, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type FormArray, ReactiveFormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';

import { STATUS_BADGE_CLASS } from '../../../core/configs/badge-class.config';
import { hasActiveSettlementPartyReferences } from '../../../core/domain/commercial-catalog/catalog-settlement-parties';
import {
  createCatalogSettlementPartyForm, type CatalogSettlementPartyForm,
} from '../../../core/factories/commercial-catalog/catalog-settlement-party-form';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import { CATALOG_MAX_INTEGER, type CatalogDocument } from '../../../core/types/commercial-catalog';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-settlement-parties',
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, TableModule, ResponsiveTableCell],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-settlement-parties.html',
})
export class CatalogSettlementParties {
  readonly parties = input.required<FormArray<CatalogSettlementPartyForm>>();
  readonly draft = input.required<Readonly<CatalogDocument>>();

  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly badgeClass = STATUS_BADGE_CLASS;
  protected readonly persisted = computed(() => new Set(this.draft().settlementParties.map(({ id }) => id)));

  protected add(): void {
    const dictionary = this.parties();
    if (dictionary.disabled) return;
    const last = dictionary.getRawValue().reduce((position, { data }) => Math.max(position, data.position), -1);
    dictionary.push(createCatalogSettlementPartyForm(Math.min(last + 1, CATALOG_MAX_INTEGER)));
    dictionary.markAsDirty();
  }

  protected withdraw(party: CatalogSettlementPartyForm): void {
    const dictionary = this.parties();
    const index = dictionary.controls.indexOf(party);
    const { id, data } = party.getRawValue();
    if (index < 0 || dictionary.disabled || data.archived) return;

    if (!this.persisted().has(id)) {
      dictionary.removeAt(index);
      dictionary.markAsDirty();
      return;
    }

    const copy = this.i18n.copy().settlementParties;
    if (hasActiveSettlementPartyReferences(this.draft(), id)) {
      this.toast.danger({ summary: copy.inUse });
      return;
    }

    const actions = this.i18n.actions();
    this.confirm.modalDecision({
      header: actions.archive,
      message: copy.archiveConfirm.replace('{{name}}', () => data.name.trim()),
      acceptLabel: actions.archive,
      rejectLabel: actions.cancel,
      acceptSeverity: 'danger',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((accepted) => {
      if (!accepted || this.parties() !== dictionary || dictionary.disabled) return;
      const { archived } = party.controls.data.controls;
      archived.setValue(true);
      archived.markAsDirty();
      this.changeDetector.markForCheck();
    });
  }
}
