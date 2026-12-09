export type UserMenuItemId =
  | 'edit-profile'
  | 'session-reservation'
  | 'coworker-records'
  | 'gm-profile'
  | 'gm-staffing'
  | 'event-signup'
  | 'my-work-log'
  | 'admin-content'
  | 'admin-commercial-catalog'
  | 'admin-staffing'
  | 'admin-coworker-records'
  | 'admin-contracts'
  | 'admin-users';

export type UserMenuSectionId =
  | 'account'
  | 'coworker'
  | 'gm-zone'
  | 'administration';

export type BuildUserMenuArgs = {
  accountTitle: string;
  coworkerTitle: string;
  gmZoneTitle: string;
  administrationTitle: string;
  editProfileLabel: string;
  sessionReservationLabel: string;
  coworkerRecordsLabel: string;
  gmProfileLabel: string;
  gmStaffingLabel: string;
  eventSignupLabel: string;
  myWorkLogLabel: string;
  adminContentLabel: string;
  adminCommercialCatalogLabel: string;
  adminStaffingLabel: string;
  adminCoworkerRecordsLabel: string;
  adminContractsLabel: string;
  adminUsersLabel: string;
  canSeeCoworker: boolean;
  canSeeGmZone: boolean;
  canSeeAdministration: boolean;
  canSeeAdminOnlyItems: boolean;
};
