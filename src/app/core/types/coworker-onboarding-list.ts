import type {
  IAdminCoworkerOnboardingCandidate,
  IAdminCoworkerOnboardingRow,
} from '../interfaces/i-admin-coworker-onboarding';

export type VisibleOnboardingRow = IAdminCoworkerOnboardingRow & {
  readonly status: Exclude<IAdminCoworkerOnboardingRow['status'], 'cancelled'>;
};

export type OnboardingListRow = {
  readonly id: string;
  readonly person: VisibleOnboardingRow | IAdminCoworkerOnboardingCandidate;
  readonly displayName: string;
  readonly status: VisibleOnboardingRow['status'] | 'not_started';
  readonly statusLabel: string | null;
  readonly statusBadgeClass: string;
  readonly statusDateLabel: string | null;
  readonly questionnaireLabel: string;
  readonly questionnaireBadgeClass: string;
  readonly privateAcceptedCount: number | null;
  readonly sharedAcknowledgedCount: number | null;
  readonly pendingActions: number;
};

export type OnboardingListFilters = {
  readonly searchText: string;
  readonly status: OnboardingListRow['status'] | 'all';
  readonly pendingOnly: boolean;
  readonly showCompleted: boolean;
};

export type OnboardingListSort = {
  readonly field: 'displayName' | 'status' | 'pendingActions';
  readonly order: 1 | -1;
};

export type OnboardingCancelRequest = {
  readonly event: Event;
  readonly onboardingId: string;
};
