export function toIsoDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function getStartOfCurrentMonthIso(baseDate: Date = new Date()): string {
  return toIsoDate(new Date(baseDate.getFullYear(), baseDate.getMonth(), 1));
}

export function getEndOfNextMonthIso(baseDate: Date = new Date()): string {
  return toIsoDate(new Date(baseDate.getFullYear(), baseDate.getMonth() + 2, 0));
}

export function getTodayIso(baseDate: Date = new Date(), timeZone?: string): string {
  if (timeZone) {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(baseDate);
  }
  return toIsoDate(baseDate);
}

export function selectUpcomingOrLatestDate(dates: readonly string[], fromDate: string): string | null {
  const sorted = [...dates].sort();
  return sorted.find(date => date >= fromDate) ?? sorted.at(-1) ?? null;
}

export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (!year) return null;
  const date = new Date(0);
  date.setFullYear(year, month, day);
  date.setHours(0, 0, 0, 0);

  return date.getFullYear() === year &&
    date.getMonth() === month &&
    date.getDate() === day
    ? date
    : null;
}

export function isValidDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

export function isValidIsoDate(value: unknown): value is string {
  return typeof value === 'string' && parseIsoDate(value) !== null;
}

export function parseIsoMonth(value: string | null | undefined): Date | null {
  if (!value || value.length !== 7 || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    return null;
  }

  const year = Number(value.slice(0, 4));
  if (year === 0) return null;
  const date = new Date(year, Number(value.slice(5)) - 1, 1);
  date.setFullYear(year);
  return date;
}

export function isValidIsoMonth(value: unknown): value is string {
  return typeof value === 'string' && parseIsoMonth(value) !== null;
}

export function compareDatesByDay(left: Date, right: Date): number {
  return (
    new Date(left.getFullYear(), left.getMonth(), left.getDate()).getTime() -
    new Date(right.getFullYear(), right.getMonth(), right.getDate()).getTime()
  );
}

export function addDays(date: Date, value: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + value);
}

export function addMonths(date: Date, value: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + value, 1);
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

function startOfWeek(date: Date, weekStartsOn: number = 1): Date {
  const localDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = (localDate.getDay() - weekStartsOn + 7) % 7;

  return addDays(localDate, -diff);
}

function endOfWeek(date: Date, weekStartsOn: number = 1): Date {
  return addDays(startOfWeek(date, weekStartsOn), 6);
}

export function isSameMonth(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth()
  );
}

export function clampDate(date: Date, minDate: Date, maxDate: Date): Date {
  if (compareDatesByDay(date, minDate) < 0) {
    return minDate;
  }

  if (compareDatesByDay(date, maxDate) > 0) {
    return maxDate;
  }

  return date;
}

export function buildMonthDays(
  monthDate: Date,
  weekStartsOn: number = 1,
): Date[] {
  const start = startOfWeek(startOfMonth(monthDate), weekStartsOn);
  const end = endOfWeek(endOfMonth(monthDate), weekStartsOn);
  const days: Date[] = [];

  for (
    let current = start;
    compareDatesByDay(current, end) <= 0;
    current = addDays(current, 1)
  ) {
    days.push(current);
  }

  return days;
}

export function formatMonthLabel(
  value: Date | string,
  locale: string = 'pl-PL',
): string {
  const date = typeof value === 'string' ? parseIsoDate(value) ?? parseIsoMonth(value) : value;

  if (!date) {
    return '';
  }

  const formatted = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
  }).format(date);

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatDateLabel(
  dateIso: string,
  locale: string = 'pl-PL',
  showWeekDay: boolean = false,
): string {
  const date = parseIsoDate(dateIso) ?? new Date(`${dateIso}T12:00:00`);
  const numericDate = `${String(date.getDate()).padStart(2, '0')}.${String(
    date.getMonth() + 1,
  ).padStart(2, '0')}.${date.getFullYear()}`;

  if (!showWeekDay) {
    return numericDate;
  }

  const weekday = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
  }).format(date);

  return `${weekday.charAt(0).toUpperCase() + weekday.slice(1)}, ${numericDate}`;
}

export function formatTimestampLabel(
  timestamp: string | null | undefined,
  locale: string = 'pl-PL',
  timeZone?: string,
): string | null {
  if (!timestamp) {
    return null;
  }

  const date = new Date(timestamp);

  if (!isValidDate(date)) {
    return null;
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone,
  }).format(date);
}

export function formatWeekdayLabel(
  dateIso: string,
  locale: string = 'pl-PL',
): string {
  const date = new Date(`${dateIso}T12:00:00`);
  const formatted = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
  }).format(date);

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function getWeekdayLabels(
  locale: string = 'pl-PL',
  weekStartsOn: number = 1,
): string[] {
  const anchor = startOfWeek(new Date(2024, 0, 3), weekStartsOn);

  return Array.from({ length: 7 }, (_, index) => {
    const label = new Intl.DateTimeFormat(locale, {
      weekday: 'short',
    })
      .format(addDays(anchor, index))
      .replace('.', '');

    return label.charAt(0).toUpperCase() + label.slice(1);
  });
}

export function toIsoDates(dates: readonly Date[]): string[] {
  return dates.map((date) => toIsoDate(date));
}

export function toLocalDayStartIso(
  dateIso: string,
  fallbackDate: Date = new Date(),
): string {
  const date = parseIsoDate(dateIso) ?? fallbackDate;

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).toISOString();
}

export function toLocalDateTime(
  dateIso: string,
  hourOffset: number,
  fallbackDate: Date = new Date(),
): Date {
  const date = parseIsoDate(dateIso) ?? fallbackDate;

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hourOffset,
  );
}
const padDatePart = (value: number): string => value.toString().padStart(2, '0');

export function formatDate(date: Date, format: string): string {
  return format
    .replace(/yyyy/g, String(date.getFullYear()))
    .replace(/MM/g, padDatePart(date.getMonth() + 1))
    .replace(/dd/g, padDatePart(date.getDate()))
    .replace(/HH/g, padDatePart(date.getHours()))
    .replace(/mm/g, padDatePart(date.getMinutes()))
    .replace(/ss/g, padDatePart(date.getSeconds()));
}
