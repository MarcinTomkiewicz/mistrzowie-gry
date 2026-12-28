import { Component, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';

import { provideTranslocoScope } from '@jsverse/transloco';

import { AnimateOnScrollModule } from 'primeng/animateonscroll';
import { ButtonModule } from 'primeng/button';

import { buildSiteUrl, VENUE_COUNTRY } from '../../../core/config/site';
import { IEventSlotCardVm } from '../../../core/interfaces/i-event-slot-card';
import type { PublicEventGmProfile } from '../../../core/types/public-event-program';
import { GmRead } from '../../../core/reads/gm/gm-read';
import { ResponseStatus } from '../../../core/services/response-status/response-status';
import { Seo } from '../../../core/services/seo/seo';
import { Storage } from '../../../core/services/storage/storage';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ISeoStructuredDataNode } from '../../../core/interfaces/i-seo';
import { normalizeText } from '../../../core/utils/normalize-text';
import { resolvePublicStorageUrl } from '../../../core/utils/storage-url';
import {
  createEventStructuredData,
  createOfferStructuredData,
  createPlaceStructuredData,
} from '../../../core/utils/structured-data';
import { formatTimeLabel } from '../../../core/utils/time-format';
import { FaqAccordion } from '../../../common/faq-accordion/faq-accordion';
import { createEventPageI18n } from '../event-page/event-page.i18n';
import { GmProfileDialog } from '../gm-profile-dialog/gm-profile-dialog';
import { SessionDialog } from '../session-dialog/session-dialog';
import {
  CHAOTIC_HIGHLIGHT_ICONS,
  CHAOTIC_SPARK_DICE,
  CHAOTIC_STANDARDS_ICONS,
} from './chaotic-thursdays.config';
import { ChaoticThursdaysEventPanel } from './chaotic-thursdays-event-panel';
import { ChaoticThursdaysFacade } from './chaotic-thursdays-facade';
import { createChaoticThursdaysI18n } from './chaotic-thursdays.i18n';

@Component({
  selector: 'app-chaotic-thursdays',
  standalone: true,
  imports: [
    RouterModule,
    ButtonModule,
    AnimateOnScrollModule,
    FaqAccordion,
    ChaoticThursdaysEventPanel,
    GmProfileDialog,
    SessionDialog,
  ],
  templateUrl: './chaotic-thursdays.html',
  styleUrl: './chaotic-thursdays.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [
    provideTranslocoScope('chaoticThursdays', 'eventPage', 'common'),
    ChaoticThursdaysFacade,
  ],
})
export class ChaoticThursdays {
  private readonly facade = inject(ChaoticThursdaysFacade);
  private readonly gmRead = inject(GmRead);
  private readonly responseStatus = inject(ResponseStatus);
  private readonly seo = inject(Seo);
  private readonly storage = inject(Storage);
  private readonly toast = inject(UiToast);
  private readonly eventPageCopy = createEventPageI18n().page;
  private readonly pageUrl = buildSiteUrl('/chaotyczne-czwartki');
  private gmProfileRequest: Subscription | null = null;

  readonly i18n = createChaoticThursdaysI18n(
    CHAOTIC_HIGHLIGHT_ICONS,
    CHAOTIC_STANDARDS_ICONS,
  );
  readonly sparkDice = CHAOTIC_SPARK_DICE;

  readonly selectedProfile = signal<PublicEventGmProfile | null>(null);
  readonly isGmDialogVisible = signal(false);

  readonly selectedCard = signal<IEventSlotCardVm | null>(null);
  readonly isSessionDialogVisible = signal(false);

  private readonly dialogContextEffect = effect((onCleanup) => {
    this.facade.selectedEdition();
    this.facade.selectedOccurrence();
    onCleanup(() => {
      this.onGmDialogVisibleChange(false);
      this.onSessionDialogVisibleChange(false);
    });
  });

  private readonly applySeoEffect = effect(() => {
    const seo = this.i18n.seo();
    const loadError = this.facade.loadError();

    if (this.facade.isLoading()) {
      this.seo.apply({
        title: seo.title,
        description: seo.description,
        canonicalUrl: this.pageUrl,
      });
      return;
    }

    if (this.facade.unavailable()) {
      const unavailable = this.eventPageCopy().unavailable;
      this.responseStatus.set(200);
      this.seo.apply({
        title: `${this.i18n.commonNav().chaoticThursdays} - ${unavailable}`,
        description: unavailable,
        canonicalUrl: this.pageUrl,
      });
      return;
    }

    if (loadError && loadError.kind !== 'program') {
      const error = this.i18n.commonErrors().server;

      this.responseStatus.set(503);
      this.seo.apply({
        title: error,
        description: error,
        canonicalUrl: this.pageUrl,
        robots: 'noindex,nofollow',
      });
      return;
    }

    this.responseStatus.set(200);

    this.seo.apply({
      title: seo.title,
      description: seo.description,
      canonicalUrl: this.pageUrl,
      structuredData: this.buildStructuredData(),
    });
  });

  onSlotSelect(slot: IEventSlotCardVm): void {
    if (!slot.canOpenDetails || !slot.sessionDetails) return;
    this.selectedCard.set(slot);
    this.isSessionDialogVisible.set(true);
  }

  onGmSelect(slot: IEventSlotCardVm): void {
    this.onGmDialogVisibleChange(false);
    const gmUserId = this.facade.selectedProgramItems().find(entry => entry.programItemId === slot.id)?.host?.userId;
    const edition = this.facade.selectedEdition();
    const occurrence = this.facade.selectedOccurrence();
    if (!gmUserId || !edition || !occurrence) {
      return;
    }

    this.gmProfileRequest = this.gmRead.getPublicEventProfile(edition.id, gmUserId).subscribe({
      next: (profile) => {
        if (this.facade.selectedEdition() !== edition || this.facade.selectedOccurrence() !== occurrence) return;
        if (!profile) {
          this.toast.danger({
            summary: this.i18n.errors().gmProfile,
            detail: this.i18n.commonErrors().notFound,
          });
          return;
        }

        this.selectedProfile.set(profile);
        this.isGmDialogVisible.set(true);
      },
      error: () => {
        if (this.facade.selectedEdition() !== edition || this.facade.selectedOccurrence() !== occurrence) return;
        this.toast.danger({
          summary: this.i18n.errors().gmProfile,
          detail: this.i18n.commonErrors().generic,
        });
      },
    });
  }

  onGmDialogVisibleChange(visible: boolean): void {
    this.isGmDialogVisible.set(visible);

    if (!visible) {
      this.gmProfileRequest?.unsubscribe();
      this.gmProfileRequest = null;
      this.selectedProfile.set(null);
    }
  }

  onSessionDialogVisibleChange(visible: boolean): void {
    this.isSessionDialogVisible.set(visible);

    if (!visible) {
      this.selectedCard.set(null);
    }
  }

  private buildStructuredData(): ISeoStructuredDataNode | undefined {
    const page = this.facade.page();
    const edition = this.facade.selectedEdition();
    const occurrences = this.facade.occurrences();

    if (!page || !edition || !occurrences.length) {
      return undefined;
    }

    const description =
      normalizeText(page.core.longDescription) ||
      normalizeText(page.core.shortDescription) ||
      undefined;
    const image =
      resolvePublicStorageUrl(this.storage, edition.coverImagePath) ?? undefined;
    const location = createPlaceStructuredData({
      venueName: edition.venueName,
      venueAddress: edition.venueAddress,
      city: edition.city,
      country: VENUE_COUNTRY,
    });
    const offers =
      edition.priceAmount === null
        ? undefined
        : createOfferStructuredData({
            price: String(edition.priceAmount),
            priceCurrency: edition.priceCurrency,
            url: this.pageUrl,
          });
    const startTime = formatTimeLabel(edition.startTime, true);
    const endTime = formatTimeLabel(edition.endTime, true);
    const subEvents = occurrences
      .slice(0, 8)
      .map((occurrence) =>
        createEventStructuredData({
          id: `${this.pageUrl}#occurrence-${occurrence.id}`,
          url: this.pageUrl,
          name: page.core.name,
          description,
          image,
          startDate: startTime
            ? `${occurrence.occurrenceDate}T${startTime}`
            : undefined,
          endDate: endTime
            ? `${occurrence.occurrenceDate}T${endTime}`
            : undefined,
          location,
          offers,
        }),
      );
    const firstOccurrence = occurrences[0];

    return createEventStructuredData({
      id: `${this.pageUrl}#event`,
      url: this.pageUrl,
      name: page.core.name,
      description,
      image,
      startDate:
        firstOccurrence && startTime
          ? `${firstOccurrence.occurrenceDate}T${startTime}`
          : undefined,
      endDate:
        firstOccurrence && endTime
          ? `${firstOccurrence.occurrenceDate}T${endTime}`
          : undefined,
      location,
      offers,
      subEvent: subEvents.length ? subEvents : undefined,
    });
  }
}
