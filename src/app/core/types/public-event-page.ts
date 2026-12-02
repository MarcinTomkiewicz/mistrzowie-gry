import type { IEventOccurrence } from '../interfaces/i-event-occurence';
import type { PublicEventProgramEntry } from './public-event-program';
import type {
  IPublicEventEdition,
  IPublicEventPage,
} from '../interfaces/i-event-page';

export type PublicEventOccurrence = Pick<IEventOccurrence, 'id' | 'occurrenceDate'>;

export type PublicEventPageResult =
  | { kind: 'unavailable' | 'no-editions' | 'invalid-default' }
  | { kind: 'ready'; page: IPublicEventPage; defaultEdition: IPublicEventEdition };

export type PublicEventPageState =
  | { kind: 'loading' | 'not-found' | 'error' }
  | { kind: 'unavailable'; path: string }
  | { kind: 'redirect'; path: string }
  | {
      kind: 'ready';
      page: IPublicEventPage;
      edition: IPublicEventEdition;
    };

export type PublicEventProgramState =
  | { kind: 'loading' | 'error' }
  | {
      kind: 'ready';
      eventId: string;
      occurrences: readonly PublicEventOccurrence[];
      program: readonly PublicEventProgramEntry[];
    };
