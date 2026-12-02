import { computed, DestroyRef, ErrorHandler, inject, Injectable, makeStateKey, signal, TransferState } from '@angular/core';
import { forkJoin, map, Subscription } from 'rxjs';

import { EventOccurrenceStatus } from '../../../core/enums/event';
import { IEventOccurrence } from '../../../core/interfaces/i-event-occurence';
import { IPublicEventPage } from '../../../core/interfaces/i-event-page';
import type { PublicEventProgramEntry } from '../../../core/types/public-event-program';
import { assertEdgeContract } from '../../../core/utils/edge-contract';
import { IOccurrenceSwitcherOption } from '../../../core/interfaces/i-occurrence-switcher';
import { EventProgramRead } from '../../../core/reads/events/event-program-read';
import { EventRead } from '../../../core/reads/events/event-read';
import { Navigation } from '../../../core/services/navigation/navigation';
import { Platform } from '../../../core/services/platform/platform';
import { ChaoticThursdaysLoadError } from '../../../core/types/chaotic-thursdays';
import {
  formatDateLabel,
  getEndOfNextMonthIso,
  getTodayIso,
  selectUpcomingOrLatestDate,
} from '../../../core/utils/date';

type ChaoticOccurrence = Pick<IEventOccurrence, 'id' | 'eventId' | 'occurrenceDate' | 'slotCapacity'>;
type ChaoticSchedule = {
  occurrences: ChaoticOccurrence[];
  programs: [string, PublicEventProgramEntry[]][];
  selectedIndex: number;
  error: 'occurrences' | 'program' | null;
};

function scheduleStateKey(editionId: string) {
  return makeStateKey<ChaoticSchedule | null>(`chaotic-thursdays-schedule:${editionId}`);
}

@Injectable()
export class ChaoticThursdaysFacade {
  private readonly destroyRef = inject(DestroyRef);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly eventProgramRead = inject(EventProgramRead);
  private readonly eventRead = inject(EventRead);
  private readonly navigation = inject(Navigation);
  private readonly platform = inject(Platform);
  private readonly transferState = inject(TransferState);

  private readonly rangeEndIso = getEndOfNextMonthIso();

  readonly page = signal<IPublicEventPage | null>(null);
  readonly selectedEventId = signal<string | null>(null);
  readonly occurrences = signal<ChaoticOccurrence[]>([]);
  readonly programsByOccurrenceId = signal<
    Map<string, PublicEventProgramEntry[]>
  >(new Map());
  readonly selectedOccurrenceIndex = signal(0);
  readonly isLoading = signal(true);
  readonly unavailable = signal(false);
  readonly loadError = signal<ChaoticThursdaysLoadError | null>(null);

  readonly editions = computed(() => this.page()?.editions ?? []);

  readonly selectedEdition = computed(() =>
    this.editions().find(edition => edition.id === this.selectedEventId()) ?? null,
  );
  readonly safeSelectedOccurrenceIndex = computed(() =>
    Math.max(0, Math.min(this.selectedOccurrenceIndex(), this.occurrences().length - 1)),
  );
  readonly selectedOccurrence = computed(() =>
    this.occurrences()[this.safeSelectedOccurrenceIndex()] ?? null,
  );

  readonly occurrenceOptions = computed<IOccurrenceSwitcherOption[]>(() =>
    this.occurrences().map((occurrence) => ({
      id: occurrence.id,
      label: formatDateLabel(occurrence.occurrenceDate),
      occurrenceDate: occurrence.occurrenceDate,
    })),
  );

  readonly selectedProgramItems = computed(() => {
    const occurrenceId = this.selectedOccurrence()?.id;
    return occurrenceId ? this.programsByOccurrenceId().get(occurrenceId) ?? [] : [];
  });

  private groupedPageRequest: Subscription | null = null;
  private occurrencesRequest: Subscription | null = null;
  private programRequest: Subscription | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.groupedPageRequest?.unsubscribe();
      this.cancelEditionRequests();
    });
  }

  load(): void {
    this.groupedPageRequest?.unsubscribe();
    this.groupedPageRequest = this.navigation.chaoticThursdaysPage.subscribe(result => {
      this.cancelEditionRequests();
      this.page.set(null);
      this.selectedEventId.set(null);
      this.resetEditionState();
      this.beginLoad();
      this.unavailable.set(result.kind === 'unavailable');

      switch (result.kind) {
        case 'loading':
          return;
        case 'unavailable':
          this.finishLoad();
          return;
        case 'ready':
          this.page.set(result.page);
          this.selectedEventId.set(result.defaultEdition.id);
          this.loadOccurrences();
          return;
        default:
          this.fail({ kind: result.kind });
      }
    });
  }

  retry(): void {
    const loadError = this.loadError();

    if (!loadError) {
      return;
    }

    switch (loadError.kind) {
      case 'occurrences':
        this.loadOccurrences();
        return;
      case 'program':
        this.loadProgram(this.occurrences());
        return;
      default:
        this.navigation.refreshChaoticThursdaysPage();
    }
  }

  selectEdition(eventId: string): void {
    if (
      eventId === this.selectedEventId() ||
      !this.editions().some((edition) => edition.id === eventId)
    ) {
      return;
    }

    this.selectedEventId.set(eventId);
    this.loadOccurrences();
  }

  selectOccurrence(index: number): void {
    this.selectedOccurrenceIndex.set(index);
  }

  private loadOccurrences(): void {
    const edition = this.selectedEdition();

    if (!edition) {
      return;
    }

    this.cancelEditionRequests();
    this.resetEditionState();
    this.beginLoad();

    if (this.platform.isBrowser) {
      const stateKey = scheduleStateKey(edition.id);
      const transferred = this.transferState.get(stateKey, null);
      this.transferState.remove(stateKey);
      if (transferred !== null) {
        this.occurrences.set(transferred.occurrences);
        this.selectedOccurrenceIndex.set(transferred.selectedIndex);
        this.programsByOccurrenceId.set(new Map(transferred.programs));
        if (transferred.error === null) this.finishLoad();
        else this.fail({ kind: transferred.error });
        return;
      }
    }

    this.occurrencesRequest = this.eventRead
      .getOccurrencesInRange(
        edition.id,
        getTodayIso(new Date(), edition.timezone),
        this.rangeEndIso,
        [EventOccurrenceStatus.Published],
      )
      .subscribe({
        next: (rows) => {
          const occurrences = rows.map(({ id, eventId, occurrenceDate, slotCapacity }) =>
            ({ id, eventId, occurrenceDate, slotCapacity }));
          this.occurrences.set(occurrences);
          const preferred = selectUpcomingOrLatestDate(occurrences.map(day => day.occurrenceDate), getTodayIso(new Date(), edition.timezone));
          this.selectedOccurrenceIndex.set(Math.max(0, occurrences.findIndex(day => day.occurrenceDate === preferred)));

          if (!occurrences.length) {
            this.finishLoad();
            return;
          }

          this.loadProgram(occurrences);
        },
        error: (cause: unknown) => this.fail({ kind: 'occurrences', cause }),
      });
  }

  private loadProgram(occurrences: ChaoticOccurrence[]): void {
    this.programRequest?.unsubscribe();
    this.programRequest = null;
    this.programsByOccurrenceId.set(new Map());
    this.beginLoad();

    if (!occurrences.length) {
      this.finishLoad();
      return;
    }

    this.programRequest = forkJoin(
      occurrences.map((occurrence) =>
        this.eventProgramRead
          .getPublicProgram(occurrence.eventId, occurrence.id)
          .pipe(
            map(({ entries }) => {
              assertEdgeContract(entries.every(entry => entry.occurrenceDate === occurrence.occurrenceDate),
                'publicEventProgram.date', 'the requested Occurrence date');
              return { occurrenceId: occurrence.id, items: entries };
            }),
          ),
      ),
    ).subscribe({
      next: (programs) => {
        this.programsByOccurrenceId.set(
          new Map(
            programs.map((program) => [
              program.occurrenceId,
              program.items,
            ]),
          ),
        );
        this.finishLoad();
      },
      error: (cause: unknown) => this.fail({ kind: 'program', cause }),
    });
  }

  private beginLoad(): void {
    this.loadError.set(null);
    this.isLoading.set(true);
  }

  private finishLoad(): void {
    this.loadError.set(null);
    this.isLoading.set(false);
    this.transferSchedule(null);
  }

  private fail(error: ChaoticThursdaysLoadError): void {
    this.loadError.set(error);
    this.isLoading.set(false);
    if (error.kind === 'occurrences' || error.kind === 'program') {
      this.transferSchedule(error.kind);
      if ('cause' in error) this.errorHandler.handleError(error.cause);
    }
  }

  private transferSchedule(error: ChaoticSchedule['error']): void {
    const editionId = this.selectedEventId();
    if (this.platform.isBrowser || editionId === null) return;
    this.transferState.set(scheduleStateKey(editionId), {
      occurrences: this.occurrences(),
      programs: [...this.programsByOccurrenceId()],
      selectedIndex: this.selectedOccurrenceIndex(),
      error,
    });
  }

  private resetEditionState(): void {
    this.selectedOccurrenceIndex.set(0);
    this.occurrences.set([]);
    this.programsByOccurrenceId.set(new Map());
  }

  private cancelEditionRequests(): void {
    this.occurrencesRequest?.unsubscribe();
    this.occurrencesRequest = null;
    this.programRequest?.unsubscribe();
    this.programRequest = null;
  }
}
