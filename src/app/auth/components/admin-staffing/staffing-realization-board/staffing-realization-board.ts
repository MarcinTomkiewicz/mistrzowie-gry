import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { provideTranslocoScope } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { distinctUntilChanged, finalize, map, Subscription } from 'rxjs';

import { LoadingOverlay } from '../../../../common/loading-overlay/loading-overlay';
import { STATUS_BADGE_CLASS } from '../../../../core/configs/badge-class.config';
import { STAFFING_AVAILABILITY_BADGE_CLASS } from '../../../../core/configs/staffing-availability.config';
import { selectCurrentStaffingCandidates } from '../../../../core/domain/staffing/candidates';
import { StaffingRealizationEditorFacade } from '../../../../core/facades/staffing/staffing-realization-editor-facade';
import type { AdminStaffingGmAvailability } from '../../../../core/interfaces/admin-staffing-availability';
import type { AdminStaffingRealizationBoard } from '../../../../core/interfaces/admin-staffing-realization-board';
import type { StaffingCandidate } from '../../../../core/interfaces/staffing-candidate';
import { UiConfirm } from '../../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../../core/services/ui-toast/ui-toast';
import { GM_STAFFING_SCOPE, STAFFING_SCOPE } from '../../../../core/translations/staffing.i18n';
import { formatDateLabel, formatTimestampLabel } from '../../../../core/utils/date';
import { getUserDisplayName } from '../../../../core/utils/user-display';
import { StaffingRealizationAvailability } from './staffing-realization-availability';
import { StaffingAdminProposal } from './staffing-admin-proposal';
import { StaffingCandidateSessionProposals } from './staffing-candidate-session-proposals';
import { StaffingConfirmedRoster } from './staffing-confirmed-roster';
import { StaffingFinalPlanEditor } from '../staffing-final-plan-editor/staffing-final-plan-editor';
import { StaffingCandidateDiscussion } from '../../../common/staffing-candidate-discussion/staffing-candidate-discussion';
import { createStaffingRealizationBoardI18n } from './staffing-realization-board.i18n';

@Component({
  selector: 'app-staffing-realization-board',
  imports: [NgTemplateOutlet, ButtonModule, DialogModule, TableModule, LoadingOverlay, StaffingRealizationAvailability, StaffingAdminProposal, StaffingFinalPlanEditor, StaffingCandidateDiscussion, StaffingCandidateSessionProposals, StaffingConfirmedRoster],
  templateUrl: './staffing-realization-board.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope('adminStaffing', STAFFING_SCOPE, GM_STAFFING_SCOPE, 'common')],
})
export class StaffingRealizationBoard {
  protected readonly facade = inject(StaffingRealizationEditorFacade);
  private readonly route = inject(ActivatedRoute);
  private readonly routeCandidateId = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('candidateId'))),
    { requireSync: true },
  );
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(UiToast);
  private readonly confirm = inject(UiConfirm);
  private realizationId = '';
  private loadSubscription: Subscription | null = null;

  protected readonly i18n = createStaffingRealizationBoardI18n();
  protected readonly board = signal<AdminStaffingRealizationBoard | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly loadFailed = signal(false);
  protected readonly hasUnsavedChanges = this.facade.store.hasUnsavedChanges;
  protected readonly selectedGm = signal<AdminStaffingGmAvailability | null>(null);
  protected readonly selectedCandidateId = signal<string | null>(null);
  protected readonly showProposal = signal(false);
  protected readonly isDeciding = signal(false);
  protected readonly statusBadgeClass = STATUS_BADGE_CLASS;
  protected readonly getUserDisplayName = getUserDisplayName;
  protected readonly formatDateLabel = formatDateLabel;
  protected readonly formatTimestampLabel = formatTimestampLabel;
  protected readonly summary = computed(() => {
    const board = this.board();
    if (!board) return [];
    const copy = this.i18n.summary();
    return [
      { key: 'required', label: copy.required, value: board.summary.required, badgeClass: 'tag-badge--info' },
      { key: 'confirmed', label: this.i18n.commonEntityStatuses().confirmed?.pluralNonMasculinePersonal, value: board.summary.confirmed, badgeClass: 'tag-badge--success' },
      { key: 'vacancies', label: copy.vacancies, value: board.summary.vacancies, badgeClass: 'tag-badge--danger' },
    ];
  });
  protected readonly candidateRows = computed(() => {
    const board = this.board();
    if (!board) return [];
    const gms = new Map(board.availability.gms.map((gm) => [gm.userId, gm]));
    const copy = this.i18n.copy();
    const origins = this.i18n.candidateOrigins();
    const scopes = this.i18n.scopes();
    const decisions = this.i18n.candidateDecisions();
    const endReasons = this.i18n.participationEndReasons();
    return board.candidates.map((candidate) => {
      const gm = gms.get(candidate.gmUserId);
      return {
        candidate,
        gm,
        originLabel: origins[candidate.origin],
        scopeLabel: scopes[candidate.scope.mode],
        stateLabel: this.i18n.candidateStateLabel(candidate.state),
        stateBadgeClass: STATUS_BADGE_CLASS[candidate.state],
        endReasonLabel: candidate.participation.endReason ? endReasons[candidate.participation.endReason] : null,
        availabilityLabel: gm ? this.i18n.availabilityStatusLabel(gm.status) : null,
        availabilityBadgeClass: gm ? STAFFING_AVAILABILITY_BADGE_CLASS[gm.status] : null,
        days: board.schedule.days.filter((day) => candidate.scope.dayIds.includes(day.id)),
        decisions: [
          { key: 'gmDecision', label: copy.fields.gmDecision, value: decisions[candidate.gmDecision],
            badgeClass: STATUS_BADGE_CLASS[candidate.gmDecision], decidedAt: candidate.gmDecidedAt },
          { key: 'adminDecision', label: copy.fields.adminDecision, value: decisions[candidate.adminDecision],
            badgeClass: STATUS_BADGE_CLASS[candidate.adminDecision], decidedAt: candidate.adminDecidedAt },
        ],
      };
    });
  });
  protected readonly candidateDetail = computed(() =>
    this.candidateRows().find((row) => row.candidate.id === this.selectedCandidateId()) ?? null,
  );
  protected readonly currentCandidateRows = computed(() => {
    const ids = new Set(selectCurrentStaffingCandidates(this.board()?.candidates ?? []).map(candidate => candidate.id));
    const endedLabel = this.i18n.commonEntityStatuses().completed?.masculine;
    return this.candidateRows().filter(row => ids.has(row.candidate.id) &&
      !(row.candidate.state === 'confirmed' && row.candidate.participation.active === true))
      .map(row => row.candidate.state === 'confirmed' && row.candidate.participation.active === false
        ? { ...row, stateLabel: endedLabel, stateBadgeClass: 'tag-badge--muted' }
        : row);
  });

  protected canDecideSelfApplication(candidate: StaffingCandidate): boolean {
    return this.board()?.realization.status !== 'archived' &&
      candidate.origin === 'self_application' && candidate.state === 'pending' &&
      candidate.submittedAt !== null;
  }

  constructor() {
    effect(() => {
      const board = this.board();
      const candidateId = this.routeCandidateId();
      this.selectedCandidateId.set(board?.candidates.find((candidate) => candidate.id === candidateId)?.id ?? null);
    });
    this.route.parent?.paramMap.pipe(
      map((params) => params.get('realizationId') ?? ''),
      distinctUntilChanged(),
      takeUntilDestroyed(),
    ).subscribe((realizationId) => {
      this.realizationId = realizationId;
      this.loadBoard();
    });
  }

  protected confirmSelfApplicationDecision(event: Event, candidate: StaffingCandidate, decision: 'accepted' | 'rejected'): void {
    if (!this.canDecideSelfApplication(candidate) || this.isDeciding()) return;
    const realizationId = this.realizationId;
    const copy = this.i18n.copy().selfApplicationDecision;
    const options = {
      message: decision === 'accepted' ? copy.acceptConfirm : copy.rejectConfirm,
      acceptLabel: decision === 'accepted' ? copy.accept : this.i18n.commonActions().reject,
      acceptIcon: decision === 'accepted' ? 'pi pi-done-it' : 'pi pi-interdiction',
      rejectLabel: this.i18n.commonActions().cancel,
      accept: () => {
        const current = this.board()?.candidates.find(item => item.id === candidate.id);
        if (this.realizationId !== realizationId || !current ||
          !this.canDecideSelfApplication(current) || this.isDeciding()) return;
        this.isDeciding.set(true);
        this.facade.decideSelfApplication(candidate.id, decision).pipe(
          takeUntilDestroyed(this.destroyRef),
          finalize(() => this.isDeciding.set(false)),
        ).subscribe({
          next: () => {
            if (this.realizationId !== realizationId) return;
            this.toast.success({
              summary: this.i18n.commonStatus().success,
              detail: decision === 'accepted' ? copy.acceptSuccess : copy.rejectSuccess,
            });
            this.loadBoard();
          },
          error: () => {
            if (this.realizationId !== realizationId) return;
            this.toast.danger({ summary: copy.failedSummary, detail: this.i18n.commonErrors().generic });
          },
        });
      },
    };
    if (decision === 'rejected') this.confirm.dangerDecision(event, options);
    else this.confirm.decision(event, options);
  }

  protected loadBoard(): void {
    this.loadSubscription?.unsubscribe();
    this.board.set(null);
    this.selectedGm.set(null);
    this.selectedCandidateId.set(null);
    this.showProposal.set(false);
    this.isLoading.set(true);
    this.loadFailed.set(false);
    this.loadSubscription = this.facade.loadBoard(this.realizationId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.isLoading.set(false)),
    ).subscribe({
      next: (board) => this.board.set(board),
      error: () => {
        this.loadFailed.set(true);
        this.toast.danger({
          summary: this.i18n.copy().loadFailed,
          detail: this.i18n.commonErrors().generic,
        });
      },
    });
  }
}
