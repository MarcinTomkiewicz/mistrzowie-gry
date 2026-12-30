import {
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { provideTranslocoScope } from '@jsverse/transloco';
import type { SortEvent } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { FloatLabelModule } from 'primeng/floatlabel';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { finalize, forkJoin, map, type Observable, tap } from 'rxjs';

import type {
  IAdminCoworkerOnboardingCandidate,
  IAdminCoworkerOnboardingRow,
} from '../../../../core/interfaces/i-admin-coworker-onboarding';
import { AdminCoworkerOnboarding } from '../../../../core/services/admin-coworker-onboarding/admin-coworker-onboarding';
import { UiConfirm } from '../../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../../core/services/ui-toast/ui-toast';
import {
  COWORKER_ONBOARDING_SCOPE,
  createCoworkerOnboardingI18n,
} from '../../../../core/translations/coworker-onboarding.i18n';
import type {
  OnboardingCancelRequest,
  OnboardingListFilters,
  OnboardingListSort,
} from '../../../../core/types/coworker-onboarding-list';
import { setControlValue } from '../../../../core/utils/form-controls';
import { LoadingOverlay } from '../../../../common/loading-overlay/loading-overlay';
import {
  getOnboardingErrorMessage,
  getOnboardingMutationErrorToast,
} from '../../../common/onboarding-error';
import {
  buildOnboardingRows,
  selectOnboardingRows,
} from './onboarding-list-rows';
import { OnboardingTable } from './onboarding-table';

@Component({
  selector: 'app-coworker-onboarding-list',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    FloatLabelModule,
    InputTextModule,
    SelectModule,
    ToggleSwitchModule,
    OnboardingTable,
    LoadingOverlay,
  ],
  templateUrl: './onboarding-list.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope(COWORKER_ONBOARDING_SCOPE, 'common')],
})
export class OnboardingList {
  private readonly api = inject(AdminCoworkerOnboarding);
  private readonly confirm = inject(UiConfirm);
  private readonly router = inject(Router);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly i18n = createCoworkerOnboardingI18n();
  protected readonly onboardings = signal<
    readonly IAdminCoworkerOnboardingRow[]
  >([]);
  private readonly candidates = signal<
    readonly IAdminCoworkerOnboardingCandidate[]
  >([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly busy = computed(() => this.loading() || this.saving());
  protected readonly loadFailed = signal(false);
  protected readonly first = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly sort = signal<OnboardingListSort>({
    field: 'displayName',
    order: 1,
  });
  protected readonly filterForm = new FormGroup({
    searchText: new FormControl('', { nonNullable: true }),
    status: new FormControl<OnboardingListFilters['status']>('all', {
      nonNullable: true,
    }),
    pendingOnly: new FormControl(false, { nonNullable: true }),
    showCompleted: new FormControl(true, { nonNullable: true }),
  });
  private readonly filterValue = toSignal(
    this.filterForm.valueChanges.pipe(
      map(() => this.filterForm.getRawValue()),
      tap(() => this.first.set(0)),
    ),
    { initialValue: this.filterForm.getRawValue() },
  );

  protected readonly statusOptions = computed(() => [
    { value: 'all', label: this.i18n.adminList().filters.allStatuses },
    { value: 'not_started', label: this.i18n.adminList().notStarted },
    ...(['in_progress', 'completed'] as const).map((value) => ({
      value,
      label: this.i18n.onboardingStatusLabel(value),
    })),
  ]);

  protected readonly rows = computed(() =>
    buildOnboardingRows(this.onboardings(), this.candidates(), this.i18n),
  );

  protected readonly filteredRows = computed(() =>
    selectOnboardingRows(this.rows(), this.filterValue(), this.sort()),
  );

  constructor() {
    this.load();
  }

  protected onSort({ field, order }: SortEvent): void {
    const current = this.sort();
    if (
      (field === 'displayName' ||
        field === 'status' ||
        field === 'pendingActions') &&
      (order === 1 || order === -1) &&
      (field !== current.field || order !== current.order)
    ) {
      this.sort.set({ field, order });
      this.first.set(0);
    }
  }

  protected onStatusChange(): void {
    const { status, showCompleted } = this.filterForm.controls;

    if (status.value === 'completed' && !showCompleted.value) {
      setControlValue(showCompleted, true);
    }
  }

  protected onShowCompletedChange(): void {
    const { status, showCompleted } = this.filterForm.controls;

    if (!showCompleted.value && status.value === 'completed') {
      setControlValue(status, 'all');
    }
  }

  protected load(): void {
    this.loading.set(true);
    this.loadFailed.set(false);

    forkJoin({
      onboardings: this.api.getOnboardings(),
      candidates: this.api.getOnboardingCandidates(),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ onboardings, candidates }) => {
          this.onboardings.set(onboardings);
          this.candidates.set(candidates);
          if (this.first() > 0) {
            const pageSize = this.pageSize();
            const lastIndex = Math.max(0, this.filteredRows().length - 1);
            const lastPageStart = Math.floor(lastIndex / pageSize) * pageSize;
            this.first.update((first) => Math.min(first, lastPageStart));
          }
        },
        error: (error: unknown) => {
          this.candidates.set([]);
          this.loadFailed.set(true);
          const fallback = this.i18n.commonErrors().generic;
          this.toast.danger({
            summary: this.i18n.loadErrors().adminOnboardings ?? fallback,
            detail: getOnboardingErrorMessage(error, this.i18n, fallback),
          });
        },
      });
  }

  protected start(userId: string): void {
    if (this.busy()) {
      return;
    }

    this.runMutation(this.api.startOnboarding(userId), ({ onboarding_id }) =>
      this.open(onboarding_id),
    );
  }

  protected open(onboardingId: string): void {
    void this.router.navigate(['/admin/coworkers/onboarding', onboardingId]);
  }

  protected confirmCancel({
    event,
    onboardingId,
  }: OnboardingCancelRequest): void {
    if (!this.canCancel(onboardingId)) return;

    this.confirm.dangerDecision(event, {
      message: this.i18n.dialogs().cancelOnboardingMessage,
      acceptLabel: this.i18n.actions().cancelOnboarding,
      acceptIcon: 'pi pi-interdiction',
      rejectLabel: this.i18n.commonActions().close,
      accept: () => {
        if (!this.canCancel(onboardingId)) return;

        const refresh = () => this.load();
        this.runMutation(
          this.api.cancelOnboarding(onboardingId),
          refresh,
          refresh,
        );
      },
    });
  }

  private canCancel(onboardingId: string): boolean {
    return (
      !this.busy() &&
      !this.loadFailed() &&
      this.onboardings().some(
        (row) =>
          row.onboarding_id === onboardingId && row.status === 'in_progress',
      )
    );
  }

  private runMutation<TResult>(
    request: Observable<TResult>,
    onSuccess: (result: TResult) => void,
    onError?: () => void,
  ): void {
    this.saving.set(true);
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (result) => {
          this.toast.success({
            summary: this.i18n.toast().mutationSuccessSummary,
            detail: this.i18n.commonStatus().changesSaved,
          });
          onSuccess(result);
        },
        error: (error: unknown) => {
          this.toast.danger(getOnboardingMutationErrorToast(error, this.i18n));
          onError?.();
        },
      });
  }
}
