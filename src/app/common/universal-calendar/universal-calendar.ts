import { Component, computed, effect, input, output, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';

import { provideTranslocoScope } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { Popover, PopoverModule } from 'primeng/popover';
import { TooltipModule } from 'primeng/tooltip';

import {
  IUniversalCalendarDay,
  IUniversalCalendarDayVm,
  IUniversalCalendarHourVm,
} from '../../core/interfaces/i-universal-calendar';
import { createCommonActionsI18n } from '../../core/translations/common.i18n';
import { UniversalCalendarMode } from '../../core/types/universal-calendar';
import {
  addMonths,
  buildMonthDays,
  clampDate,
  compareDatesByDay,
  formatDateLabel,
  formatMonthLabel,
  getEndOfNextMonthIso,
  getStartOfCurrentMonthIso,
  getTodayIso,
  getWeekdayLabels,
  isSameMonth,
  parseIsoDate,
  parseIsoMonth,
  startOfMonth,
  toIsoDate,
  toIsoDates,
} from '../../core/utils/date';
import { UNIVERSAL_CALENDAR_CONFIG } from './universal-calendar.config';

@Component({
  selector: 'app-universal-calendar',
  standalone: true,
  imports: [ButtonModule, PopoverModule, TooltipModule],
  templateUrl: './universal-calendar.html',
  styleUrl: './universal-calendar.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope('common')],
})
export class UniversalCalendar {
  readonly days = input<readonly IUniversalCalendarDay[]>([]);
  readonly selectedDate = input<string | null>(null);
  readonly visibleMonth = input<string | null>(null);
  readonly mode = input<UniversalCalendarMode>('readonly');
  readonly disabled = input<boolean>(false);
  readonly minDate = input<string>(getStartOfCurrentMonthIso());
  readonly maxDate = input<string>(getEndOfNextMonthIso());

  readonly dateSelected = output<string | null>();
  readonly visibleDatesChange = output<string[]>();
  readonly visibleMonthChange = output<string>();

  readonly commonActions = createCommonActionsI18n();
  readonly dayDetailsPopover = viewChild<Popover>('dayDetailsPopover');

  readonly currentMonth = signal(startOfMonth(new Date()));
  readonly activeDayDetails = signal<IUniversalCalendarDayVm | null>(null);
  private pendingDayDetails:
    | { day: IUniversalCalendarDayVm; target: HTMLElement }
    | null = null;

  readonly dayMap = computed(() => {
    const map = new Map<string, IUniversalCalendarDay>();

    for (const day of this.days()) {
      map.set(day.date, day);
    }

    return map;
  });

  readonly minDay = computed(
    () => parseIsoDate(this.minDate()) ?? startOfMonth(new Date()),
  );

  readonly maxDay = computed(() => {
    const fallback = parseIsoDate(getEndOfNextMonthIso()) ?? new Date();
    const parsed = parseIsoDate(this.maxDate()) ?? fallback;

    return compareDatesByDay(parsed, this.minDay()) < 0 ? this.minDay() : parsed;
  });

  readonly minMonth = computed(() => startOfMonth(this.minDay()));
  readonly maxMonth = computed(() => startOfMonth(this.maxDay()));

  readonly monthLabel = computed(() =>
    formatMonthLabel(this.currentMonth(), UNIVERSAL_CALENDAR_CONFIG.locale),
  );

  readonly weekdayLabels = computed(() =>
    getWeekdayLabels(
      UNIVERSAL_CALENDAR_CONFIG.locale,
      UNIVERSAL_CALENDAR_CONFIG.weekStartsOn,
    ),
  );

  readonly visibleDates = computed(() =>
    buildMonthDays(
      this.currentMonth(),
      UNIVERSAL_CALENDAR_CONFIG.weekStartsOn,
    ),
  );

  readonly canGoPrev = computed(
    () =>
      compareDatesByDay(addMonths(this.currentMonth(), -1), this.minMonth()) >= 0,
  );

  readonly canGoNext = computed(
    () =>
      compareDatesByDay(addMonths(this.currentMonth(), 1), this.maxMonth()) <= 0,
  );

  readonly calendarDays = computed(() =>
    this.visibleDates().map((date) => this.createCalendarDay(date)),
  );

  constructor() {
    effect(() => {
      const month = parseIsoMonth(this.visibleMonth());
      if (!month || compareDatesByDay(month, this.minMonth()) < 0 ||
        compareDatesByDay(month, this.maxMonth()) > 0) return;

      this.currentMonth.set(month);
    });

    effect(() => {
      const selectedDate = parseIsoDate(this.selectedDate());

      if (!selectedDate) {
        return;
      }

      this.currentMonth.set(
        clampDate(startOfMonth(selectedDate), this.minMonth(), this.maxMonth()),
      );
    });

    effect(() => {
      this.visibleDatesChange.emit(toIsoDates(this.visibleDates()));
    });
  }

  previousMonth(): void {
    if (!this.canGoPrev()) {
      return;
    }

    const month = addMonths(this.currentMonth(), -1);
    this.currentMonth.set(month);
    this.visibleMonthChange.emit(toIsoDate(month).slice(0, 7));
  }

  nextMonth(): void {
    if (!this.canGoNext()) {
      return;
    }

    const month = addMonths(this.currentMonth(), 1);
    this.currentMonth.set(month);
    this.visibleMonthChange.emit(toIsoDate(month).slice(0, 7));
  }

  handleDayClick(event: Event, day: IUniversalCalendarDayVm): void {
    if (!day.canInspect) {
      return;
    }

    if (day.canSelect) {
      this.dateSelected.emit(this.selectedDate() === day.iso ? null : day.iso);
    }

    if (this.isCompactDayDetailsViewport()) {
      const popover = this.dayDetailsPopover();
      const target = event.currentTarget;

      if (!(target instanceof HTMLElement) || !popover) {
        return;
      }

      if (popover.overlayVisible()) {
        if (popover.target === target) {
          this.pendingDayDetails = null;
          popover.hide();

          return;
        }

        this.pendingDayDetails = { day, target };
        popover.hide();

        return;
      }

      this.showDayDetails(day, target);
    }
  }

  handleDayDetailsHide(): void {
    const pendingDayDetails = this.pendingDayDetails;
    this.pendingDayDetails = null;

    if (pendingDayDetails) {
      this.showDayDetails(pendingDayDetails.day, pendingDayDetails.target);

      return;
    }

    this.activeDayDetails.set(null);
  }

  onDayKeydown(event: KeyboardEvent, day: IUniversalCalendarDayVm): void {
    if (event.key !== 'Enter' && event.key !== ' ') {
      return;
    }

    event.preventDefault();
    this.handleDayClick(event, day);
  }

  private createCalendarDay(date: Date): IUniversalCalendarDayVm {
    const iso = toIsoDate(date);
    const sourceDay = this.dayMap().get(iso);
    const isCurrentMonth = isSameMonth(date, this.currentMonth());
    const isBaseDisabled =
      this.disabled() ||
      !isCurrentMonth ||
      this.isPastDay(date) ||
      this.isOutOfRange(date);
    const hours = this.createHours(
      sourceDay?.hours ?? UNIVERSAL_CALENDAR_CONFIG.emptyHours,
    );
    const isUnavailable =
      !!sourceDay?.isBlocked || !hours.some((hour) => hour.isActive);
    const isDisabled =
      isBaseDisabled || (this.mode() === 'reservation' && isUnavailable);
    const canInspect = isCurrentMonth;
    const showDetailsHint = canInspect && !this.isOutOfRange(date) && !this.isPastDay(date);
    const canSelect = !isDisabled;

    return {
      iso,
      label: formatDateLabel(
        iso,
        UNIVERSAL_CALENDAR_CONFIG.locale,
        true,
      ),
      dayNumber: date.getDate(),
      availabilityCount: sourceDay?.availabilityCount,
      hours,
      isCurrentMonth,
      isDisabled,
      isSelected: this.selectedDate() === iso,
      canInspect,
      showDetailsHint,
      canSelect,
    };
  }

  private createHours(
    sourceHours: readonly boolean[] | null | undefined,
  ): readonly IUniversalCalendarHourVm[] {
    const totalSlots = Math.max(
      UNIVERSAL_CALENDAR_CONFIG.slotCount,
      sourceHours?.length ?? 0,
    );

    return Array.from({ length: totalSlots }, (_, index) => {
      const isActive = !!sourceHours?.[index];
      const hour = UNIVERSAL_CALENDAR_CONFIG.slotStartHour + index;

      return {
        index,
        isActive,
        label: `${this.formatHour(hour)} - ${this.formatHour(hour + 1)}`,
      };
    });
  }

  private formatHour(hour: number): string {
    return `${String(hour).padStart(2, '0')}:00`;
  }

  private showDayDetails(day: IUniversalCalendarDayVm, target: HTMLElement): void {
    this.activeDayDetails.set(day);
    queueMicrotask(() => this.dayDetailsPopover()?.show(null, target));
  }

  private isCompactDayDetailsViewport(): boolean {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia('(max-width: 767px)').matches
    );
  }

  private isPastDay(date: Date): boolean {
    const today = parseIsoDate(getTodayIso()) ?? new Date();

    return compareDatesByDay(date, today) < 0;
  }

  private isOutOfRange(date: Date): boolean {
    return (
      compareDatesByDay(date, this.minDay()) < 0 ||
      compareDatesByDay(date, this.maxDay()) > 0
    );
  }
}
