import { STATUS_BADGE_CLASS } from '../../../../core/configs/badge-class.config';
import type {
  IAdminCoworkerOnboardingCandidate,
  IAdminCoworkerOnboardingRow,
} from '../../../../core/interfaces/i-admin-coworker-onboarding';
import type { createCoworkerOnboardingI18n } from '../../../../core/translations/coworker-onboarding.i18n';
import type {
  OnboardingListFilters,
  OnboardingListRow,
  OnboardingListSort,
  VisibleOnboardingRow,
} from '../../../../core/types/coworker-onboarding-list';
import { formatTimestampLabel } from '../../../../core/utils/date';
import { normalizeText } from '../../../../core/utils/normalize-text';
import { getUserDisplayName } from '../../../../core/utils/user-display';
import { countAdminOnboardingPendingActions } from '../onboarding-progress';

const ONBOARDING_STATUS_ORDER = {
  not_started: 0,
  in_progress: 1,
  completed: 2,
} as const satisfies Record<OnboardingListRow['status'], number>;

export function buildOnboardingRows(
  onboardings: readonly IAdminCoworkerOnboardingRow[],
  candidates: readonly IAdminCoworkerOnboardingCandidate[],
  i18n: ReturnType<typeof createCoworkerOnboardingI18n>,
): OnboardingListRow[] {
  // Cancelled records also exclude the user from the candidate list.
  const onboardingUsers = new Set(onboardings.map((row) => row.user_id));
  return [
    ...onboardings
      .filter((row): row is VisibleOnboardingRow => row.status !== 'cancelled')
      .map((row) => createOnboardingRow(row, row, i18n)),
    ...candidates
      .filter((candidate) => !onboardingUsers.has(candidate.user_id))
      .map((candidate) => createOnboardingRow(candidate, null, i18n)),
  ];
}

function createOnboardingRow(
  person: OnboardingListRow['person'],
  onboarding: VisibleOnboardingRow | null,
  i18n: ReturnType<typeof createCoworkerOnboardingI18n>,
): OnboardingListRow {
  const statusDate =
    onboarding?.status === 'completed'
      ? onboarding.completed_at
      : onboarding?.started_at;
  const questionnaire = questionnaireStage(onboarding, i18n);

  return {
    id: onboarding?.onboarding_id ?? `candidate:${person.user_id}`,
    person,
    displayName:
      getUserDisplayName({
        firstName: person.first_name,
        nickname: person.nickname,
        useNickname: person.use_nickname,
      }) ||
      person.email ||
      '',
    status: onboarding?.status ?? 'not_started',
    statusLabel: onboarding
      ? i18n.onboardingStatusLabel(onboarding.status)
      : i18n.adminList().notStarted,
    statusBadgeClass: `tag-badge ${
      onboarding ? STATUS_BADGE_CLASS[onboarding.status] : 'tag-badge--muted'
    }`,
    statusDateLabel: formatTimestampLabel(statusDate),
    questionnaireLabel: questionnaire.label,
    questionnaireBadgeClass: `tag-badge ${questionnaire.badgeClass}`,
    privateAcceptedCount: onboarding?.private_accepted_count ?? null,
    sharedAcknowledgedCount:
      onboarding?.status === 'completed'
        ? onboarding.shared_acknowledged_count
        : null,
    pendingActions: onboarding
      ? countAdminOnboardingPendingActions(onboarding)
      : 0,
  };
}

function questionnaireStage(
  onboarding: VisibleOnboardingRow | null,
  i18n: ReturnType<typeof createCoworkerOnboardingI18n>,
) {
  if (!onboarding || !onboarding.questionnaire_exists) {
    const values = i18n.commonValues();
    return {
      label: onboarding ? values.notAvailable : values.notApplicable,
      badgeClass: STATUS_BADGE_CLASS.closed,
    };
  }
  const fields = i18n.fields();
  if (!onboarding.questionnaire_complete) {
    return {
      label: fields.questionnaireExists,
      badgeClass: STATUS_BADGE_CLASS.in_progress,
    };
  }
  return onboarding.questionnaire_validated
    ? {
        label: fields.questionnaireValidated,
        badgeClass: STATUS_BADGE_CLASS.completed,
      }
    : {
        label: fields.questionnaireComplete,
        badgeClass: STATUS_BADGE_CLASS.pending,
      };
}

export function selectOnboardingRows(
  rows: readonly OnboardingListRow[],
  filters: OnboardingListFilters,
  { field, order }: OnboardingListSort,
): OnboardingListRow[] {
  const query = normalizeText(filters.searchText)?.toLocaleLowerCase('pl');

  return rows
    .filter(
      (row) =>
        (!query ||
          [row.person.first_name, row.person.nickname, row.person.email].some(
            (value) => value?.toLocaleLowerCase('pl').includes(query),
          )) &&
        (filters.status === 'all' || row.status === filters.status) &&
        (!filters.pendingOnly || row.pendingActions > 0) &&
        (filters.showCompleted || row.status !== 'completed'),
    )
    .sort((left, right) => {
      const byName = left.displayName.localeCompare(right.displayName, 'pl');
      const primary =
        field === 'status'
          ? ONBOARDING_STATUS_ORDER[left.status] -
            ONBOARDING_STATUS_ORDER[right.status]
          : field === 'pendingActions'
            ? left.pendingActions - right.pendingActions
            : byName;

      return primary * order || byName || left.id.localeCompare(right.id, 'en');
    });
}
