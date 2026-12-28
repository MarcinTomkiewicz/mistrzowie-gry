import { Component, computed, inject, output, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';

import { provideTranslocoScope } from '@jsverse/transloco';

import { ButtonModule } from 'primeng/button';
import { DividerModule } from 'primeng/divider';
import { SkeletonModule } from 'primeng/skeleton';

import { buildUserMenu } from '../../../core/factories/user-menu.factory';
import { Auth } from '../../../core/services/auth/auth';
import { hasMinimumRole } from '../../../core/utils/roles';
import { createUserMenuPanelI18n } from './user-menu-panel.i18n';

@Component({
  selector: 'app-user-menu-panel',
  standalone: true,
  imports: [RouterLink, ButtonModule, DividerModule, SkeletonModule],
  templateUrl: './user-menu-panel.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope('auth', 'common')],
})
export class UserMenuPanel {
  private readonly auth = inject(Auth);

  readonly closed = output<void>();

  readonly i18n = createUserMenuPanelI18n();

  readonly usernameDisplay = computed(() => this.auth.displayName());
  readonly isAuthLoading = computed(() => !this.auth.isReady());

  readonly menuSections = computed(() =>
    buildUserMenu({
      accountTitle: this.i18n.userMenu().accountSectionTitle,
      coworkerTitle: this.i18n.userMenu().coworkerSectionTitle,
      gmZoneTitle: this.i18n.userMenu().gmZoneSectionTitle,
      administrationTitle: this.i18n.userMenu().administrationSectionTitle,
      editProfileLabel: this.i18n.commonNav().editProfile,
      coworkerRecordsLabel: this.i18n.commonNav().coworkerRecords,
      gmProfileLabel: this.i18n.commonNav().gmProfile,
      gmStaffingLabel: this.i18n.commonNav().gmStaffing,
      eventSignupLabel: this.i18n.commonNav().eventSignup,
      myWorkLogLabel: this.i18n.userMenu().myWorkLogLabel,
      adminContentLabel: this.i18n.commonNav().contentAdministration,
      adminCommercialCatalogLabel: this.i18n.commonNav().commercialCatalog,
      adminStaffingLabel: this.i18n.commonNav().staffingManagement,
      adminCoworkerRecordsLabel:
        this.i18n.commonNav().adminCoworkerRecords,
      adminContractsLabel: this.i18n.commonNav().adminContracts,
      adminUsersLabel: this.i18n.commonNav().usersAdministration,
      canSeeCoworker: hasMinimumRole(this.auth.user(), 'gm'),
      canSeeGmZone: hasMinimumRole(this.auth.user(), 'gm'),
      canSeeAdministration: hasMinimumRole(
        this.auth.user(),
        'customer_manager',
      ),
      canSeeAdminOnlyItems: hasMinimumRole(this.auth.user(), 'admin'),
    }),
  );

  readonly logoutLabel = computed(() => this.i18n.commonActions().logout);

  onNavigate(): void {
    this.closed.emit();
  }

  logout(): void {
    this.auth.logout('/').subscribe({
      next: () => {
        this.closed.emit();
      },
      error: () => {
        this.closed.emit();
      },
    });
  }
}
