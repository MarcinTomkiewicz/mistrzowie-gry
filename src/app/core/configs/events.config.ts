export const EVENT_SLUGS = {
  chaoticThursdays: 'chaotyczne-czwartki',
} as const;

export type EventSlug = (typeof EVENT_SLUGS)[keyof typeof EVENT_SLUGS];

export const EVENT_KEYS = {
  chaoticThursdays: 'chaotic-thursdays',
  pga: 'pga-x-nocne-retro-granie',
} as const;

export const EVENT_PARTICIPANT_CONTACT_PHONES: Readonly<Partial<Record<string, string>>> = {
  [EVENT_KEYS.pga]: '792 314 240',
};

export const EVENT_CURRENCIES = ['PLN', 'EUR', 'USD', 'GBP', 'CHF', 'CZK', 'SEK', 'NOK', 'DKK'] as const;
export const EVENT_PRICE_BASES = ['per_participant', 'per_session', 'per_group', 'per_event'] as const;

export const MAX_GLOBAL_EVENT_DATES = 732;

export function isPublicEventSlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && !value.startsWith('stf-');
}

export function buildPublicEventPath(
  eventKey: string,
  editionSlug: string | null = null,
): string {
  const corePath = `/wydarzenia/${encodeURIComponent(eventKey)}`;
  return editionSlug === null ? corePath : `${corePath}/${encodeURIComponent(editionSlug)}`;
}
