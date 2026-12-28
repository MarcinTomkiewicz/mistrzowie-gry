import { CommonModule } from '@angular/common';
import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TabsModule } from 'primeng/tabs';
import { provideTranslocoScope } from '@jsverse/transloco';

import type {
  GmProfilePresentation,
  IGmPublicProfile,
} from '../../../core/interfaces/i-gm-public-profile';
import {
  GM_PROFILE_DIALOG_TABS,
  GmProfileDialogTabDefinition,
  GmProfileDialogTabId,
} from '../../../core/types/gm-dialog';
import { SessionDifficultyLevel } from '../../../core/types/sessions';
import { Storage } from '../../../core/services/storage/storage';
import { resolveLanguageFlagClass } from '../../../core/utils/language';
import { normalizeText } from '../../../core/utils/normalize-text';
import { getGmPublicProfileDisplayName } from '../../../core/utils/user-display';
import { SessionList } from '../../../common/session-list/session-list';
import { createGmProfileDialogI18n } from './gm-profile-dialog.i18n';
import type {
  ISessionListLabels,
  SessionPresentation,
} from '../../../core/interfaces/i-session';
import { SystemChip } from '../../../common/system-chip/system-chip';

interface IGmProfileDialogTabOption {
  value: GmProfileDialogTabId;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-gm-profile-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    SelectModule,
    TabsModule,
    SessionList,
    SystemChip,
  ],
  templateUrl: './gm-profile-dialog.html',
  styleUrl: './gm-profile-dialog.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope('ourTeam', 'common', 'sessions')],
})
export class GmProfileDialog<
  TProfile extends GmProfilePresentation = IGmPublicProfile,
> {
  private readonly storage = inject(Storage);

  readonly visible = input(false);
  readonly profile = input<TProfile | null>(null);
  readonly profiles = input<readonly TProfile[]>([]);
  readonly enableProfileNavigation = input(false);
  readonly showCharacterSheets = input(true);

  readonly visibleChange = output<boolean>();
  readonly profileChange = output<TProfile>();

  readonly i18n = createGmProfileDialogI18n();
  readonly placeholderImageSrc = '/logo/logoMG-transparent.png';

  readonly tabs = computed(() =>
    [...GM_PROFILE_DIALOG_TABS].sort((a, b) => a.order - b.order),
  );

  readonly tabOptions = computed<IGmProfileDialogTabOption[]>(() =>
    this.tabs().map((tab) => ({
      value: tab.id,
      label: this.resolveTabLabel(tab.id),
      icon: tab.icon,
    })),
  );

  readonly activeTab = signal<GmProfileDialogTabId>('profile');

  readonly mobileTabControl = new FormControl<GmProfileDialogTabId>('profile', {
    nonNullable: true,
  });

  readonly displayName = computed(() => {
    const profile = this.profile();

    if (!profile) {
      return '';
    }

    return getGmPublicProfileDisplayName(profile);
  });

  readonly imageUrl = computed(() => {
    const profile = this.profile();
    const imagePath = normalizeText(profile?.profile.image);

    if (!imagePath) {
      return null;
    }

    return this.storage.getPublicUrl(imagePath);
  });

  readonly systems = computed<SessionPresentation['system'][]>(() => {
    const profile = this.profile();

    if (!profile) {
      return [];
    }

    const seen = new Set<string>();

    return profile.sessions
      .map((session) => session.system)
      .filter(
        (system) => !!normalizeText(system.name),
      )
      .filter((system) => {
        if (seen.has(system.id)) {
          return false;
        }

        seen.add(system.id);
        return true;
      });
  });

  readonly sessionListLabels = computed<ISessionListLabels>(() => ({
    systemLabel: this.i18n.commonLabels().rpgSystem,
    titleLabel: this.i18n.sessionForm().titleLabel,
    difficultyLabel: this.i18n.sessionForm().difficultyLabel,
    playersLabel: this.i18n.list().playersHeaderLabel,
    minAgeLabel: this.i18n.commonLabels().age,
    editLabel: '',
    deleteLabel: '',
  }));

  readonly difficultyLabels = computed<Record<SessionDifficultyLevel, string>>(
    () => {
      const difficulty = this.i18n.difficulty();

      return {
        beginner: this.i18n.commonLabels().forBeginners,
        intermediate: difficulty.intermediate,
        advanced: difficulty.advanced,
      };
    },
  );

  readonly profileLanguageFlags = computed(() => {
    const profile = this.profile();

    return (
      profile?.profile.languages?.map((language) => ({
        id: language.id,
        label: language.label,
        className: resolveLanguageFlagClass(language.flagCode) ?? '',
      })) ?? []
    );
  });

  readonly currentProfileIndex = computed(() => {
    const profile = this.profile();

    if (!profile) {
      return -1;
    }

    return this.profiles().findIndex(
      (item) => item.profile.id === profile.profile.id,
    );
  });

  readonly canGoPreviousProfile = computed(
    () => this.enableProfileNavigation() && this.currentProfileIndex() > 0,
  );

  readonly canGoNextProfile = computed(() => {
    const currentIndex = this.currentProfileIndex();

    return (
      this.enableProfileNavigation() &&
      currentIndex >= 0 &&
      currentIndex < this.profiles().length - 1
    );
  });

  resolveTabLabel(tabId: GmProfileDialogTabId): string {
    switch (tabId) {
      case 'profile':
        return this.i18n.dialog().profileTabLabel;
      case 'sessions':
        return this.i18n.dialog().sessionsTabLabel;
    }
  }

  trackTab(_: number, tab: GmProfileDialogTabDefinition): GmProfileDialogTabId {
    return tab.id;
  }

  onTabChange(tabId: GmProfileDialogTabId): void {
    this.activeTab.set(tabId);

    if (this.mobileTabControl.value !== tabId) {
      this.mobileTabControl.setValue(tabId, { emitEvent: false });
    }
  }

  onMobileTabChange(tabId: GmProfileDialogTabId | null): void {
    if (!tabId) {
      return;
    }

    this.onTabChange(tabId);
  }

  onVisibleChange(next: boolean): void {
    if (!next) {
      this.resetState();
    }

    this.visibleChange.emit(next);
  }

  close(): void {
    this.resetState();
    this.visibleChange.emit(false);
  }

  resolveDifficultyLabel(value: SessionDifficultyLevel): string {
    return this.difficultyLabels()[value];
  }

  previousProfile(): void {
    const currentIndex = this.currentProfileIndex();

    if (currentIndex <= 0) {
      return;
    }

    const previousProfile = this.profiles()[currentIndex - 1];

    if (previousProfile) {
      this.profileChange.emit(previousProfile);
    }
  }

  nextProfile(): void {
    const currentIndex = this.currentProfileIndex();

    if (currentIndex < 0 || currentIndex >= this.profiles().length - 1) {
      return;
    }

    const nextProfile = this.profiles()[currentIndex + 1];

    if (nextProfile) {
      this.profileChange.emit(nextProfile);
    }
  }

  private resetState(): void {
    this.activeTab.set('profile');
    this.mobileTabControl.setValue('profile', { emitEvent: false });
  }
}
