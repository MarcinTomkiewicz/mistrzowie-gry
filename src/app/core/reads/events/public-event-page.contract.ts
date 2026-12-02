import { isPublicEventSlug } from '../../configs/events.config';
import { ParticipantSignupKind } from '../../enums/event';
import type { IPublicEventPage } from '../../interfaces/i-event-page';
import type { PublicEventPageResult } from '../../types/public-event-page';
import {
  assertEdgeContract,
  createEdgeArrayReader,
  createEdgeLiteralReader,
  createEdgeNullableReader,
  createEdgeObjectReader,
  readEdgeBoolean,
  readEdgeInteger,
  readEdgeNonBlankString,
  readEdgeNullableInteger,
  readEdgeNullableString,
  readEdgeString,
  readEdgeUuid,
} from '../../utils/edge-contract';

const readPage = createEdgeObjectReader({
  core: createEdgeObjectReader({
    id: readEdgeUuid,
    key: readEdgeString,
    name: readEdgeString,
    shortDescription: readEdgeNullableString,
    longDescription: readEdgeNullableString,
    coverImagePath: readEdgeNullableString,
  }),
  defaultEventId: createEdgeNullableReader(readEdgeUuid),
  editions: createEdgeArrayReader(createEdgeObjectReader({
    id: readEdgeUuid,
    slug: readEdgeString,
    city: readEdgeString,
    venueName: readEdgeNullableString,
    venueAddress: readEdgeNullableString,
    priceAmount: createEdgeNullableReader(readPriceAmount),
    priceCurrency: readEdgeString,
    priceLabel: readEdgeNullableString,
    coverImagePath: readEdgeNullableString,
    facebookLink: readEdgeNullableString,
    isForBeginners: readEdgeBoolean,
    timezone: readTimeZone,
    startTime: readEdgeString,
    endTime: readEdgeString,
    participantSignupKind: createEdgeLiteralReader(Object.values(ParticipantSignupKind)),
    signupRequired: readEdgeBoolean,
    defaultSlotCapacity: readEdgeInteger,
    defaultParticipantCapacity: readEdgeNullableInteger,
    displayOrder: readEdgeInteger,
  })),
});

export function readPublicEventPage(value: unknown, eventKey: string): IPublicEventPage | null {
  if (value === null) return null;

  const page = readPage(value, 'publicEventPage');
  assertEdgeContract(page.core.key === eventKey && isPublicEventSlug(page.core.key),
    'publicEventPage.core.key', 'the requested canonical Core key');
  assertEdgeContract(page.editions.every(edition => isPublicEventSlug(edition.slug)) &&
    new Set(page.editions.map(edition => edition.id)).size === page.editions.length &&
    new Set(page.editions.map(edition => edition.slug)).size === page.editions.length,
  'publicEventPage.editions', 'unique public Edition IDs and canonical slugs');
  return page;
}

export function resolvePublicEventPage(page: IPublicEventPage | null): PublicEventPageResult {
  if (page === null) return { kind: 'unavailable' };
  if (page.editions.length === 0) return { kind: 'no-editions' };

  const defaultEdition = page.editions.find(edition => edition.id === page.defaultEventId);
  return defaultEdition ? { kind: 'ready', page, defaultEdition } : { kind: 'invalid-default' };
}

function readPriceAmount(value: unknown, path: string): number {
  assertEdgeContract(typeof value === 'number' && Number.isFinite(value), path, 'a finite amount');
  return value;
}

function readTimeZone(value: unknown, path: string): string {
  const timeZone = readEdgeNonBlankString(value, path);
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone });
  } catch {
    assertEdgeContract(false, path, 'a supported time zone');
  }
  return timeZone;
}
