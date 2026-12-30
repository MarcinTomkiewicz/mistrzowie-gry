import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { finalize, type Subscription } from 'rxjs';

import { STATUS_BADGE_CLASS } from '../../../../core/configs/badge-class.config';
import type {
  IAdminSharedDocument,
  IAdminSharedDocumentAssignment,
} from '../../../../core/interfaces/i-admin-coworker-onboarding';
import { AdminCoworkerOnboarding } from '../../../../core/services/admin-coworker-onboarding/admin-coworker-onboarding';
import { UiToast } from '../../../../core/services/ui-toast/ui-toast';
import type { createCoworkerOnboardingI18n } from '../../../../core/translations/coworker-onboarding.i18n';
import { formatTimestampLabel } from '../../../../core/utils/date';
import { getUserDisplayName } from '../../../../core/utils/user-display';
import { getOnboardingErrorMessage } from '../../../common/onboarding-error';

@Component({
  selector: 'app-shared-document-confirmations',
  imports: [DialogModule, TableModule],
  templateUrl: './shared-document-confirmations.html',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class SharedDocumentConfirmations {
  private readonly api = inject(AdminCoworkerOnboarding);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;
  private readonly assignments = signal<
    readonly IAdminSharedDocumentAssignment[]
  >([]);

  readonly translations =
    input.required<ReturnType<typeof createCoworkerOnboardingI18n>>();

  protected readonly document = signal<IAdminSharedDocument | null>(null);
  protected readonly loading = signal(false);
  protected readonly rows = computed(() => {
    const statuses = this.translations().assignmentStatuses();
    return this.assignments().map((assignment) => ({
      id: assignment.assignment_id,
      email: assignment.email,
      name:
        getUserDisplayName({
          firstName: assignment.first_name,
          nickname: assignment.nickname,
          useNickname: assignment.use_nickname,
        }) || assignment.email,
      status: statuses?.[assignment.status],
      statusClass: 'tag-badge ' + STATUS_BADGE_CLASS[assignment.status],
      acknowledgedAt: formatTimestampLabel(assignment.acknowledged_at),
    }));
  });

  open(document: IAdminSharedDocument): void {
    this.close();
    this.document.set(document);
    this.loading.set(true);
    this.request = this.api
      .getSharedDocumentAssignments(document.document_id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (assignments) => this.assignments.set(assignments),
        error: (error: unknown) => {
          this.close();
          const i18n = this.translations();
          this.toast.danger({
            summary: getOnboardingErrorMessage(
              error,
              i18n,
              i18n.loadErrors().sharedDocuments,
            ),
          });
        },
      });
  }

  close(): void {
    this.request?.unsubscribe();
    this.document.set(null);
    this.assignments.set([]);
  }
}
