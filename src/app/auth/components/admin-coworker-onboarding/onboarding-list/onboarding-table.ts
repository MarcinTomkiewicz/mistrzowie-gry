import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  output,
} from '@angular/core';
import type { SortEvent } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { TableModule } from 'primeng/table';

import { ContextHelp } from '../../../../common/context-help/context-help';
import type { createCoworkerOnboardingI18n } from '../../../../core/translations/coworker-onboarding.i18n';
import type {
  OnboardingCancelRequest,
  OnboardingListRow,
  OnboardingListSort,
} from '../../../../core/types/coworker-onboarding-list';
import { ResponsiveTableCell } from '../../../common/responsive-table-cell/responsive-table-cell';

@Component({
  selector: 'app-onboarding-table',
  imports: [ButtonDirective, TableModule, ContextHelp, ResponsiveTableCell],
  host: { class: 'w-100 overflow-x-auto' },
  templateUrl: './onboarding-table.html',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class OnboardingTable {
  readonly i18n =
    input.required<ReturnType<typeof createCoworkerOnboardingI18n>>();
  readonly rows = input.required<OnboardingListRow[]>();
  readonly busy = input.required<boolean>();
  readonly sort = input.required<OnboardingListSort>();
  readonly first = model.required<number>();
  readonly pageSize = model.required<number>();

  readonly sortRequested = output<SortEvent>();
  readonly startRequested = output<string>();
  readonly openRequested = output<string>();
  readonly cancelRequested = output<OnboardingCancelRequest>();

  protected readonly rowsPerPageOptions = [10, 25, 50];
  protected readonly documentColumns = computed(() => {
    const i18n = this.i18n();
    const copy = i18n.adminList();
    return [
      {
        field: 'privateAcceptedCount' satisfies keyof OnboardingListRow,
        label: i18n.commonEntityStatuses().private.neuter,
        hint: copy.privateDocumentsHint,
      },
      {
        field: 'sharedAcknowledgedCount' satisfies keyof OnboardingListRow,
        label: copy.sharedDocuments,
        hint: copy.sharedDocumentsHint,
      },
    ] as const;
  });
}
