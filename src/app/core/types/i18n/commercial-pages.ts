import type { MaterializedFieldKey } from '../commercial-materialized';
import type { DurationTranslations } from '../duration-format';

export type CommercialPageLabelsTranslations = {
  effectiveFrom: string;
};

export type CommercialProductValueTranslations = {
  duration: DurationTranslations;
};

export type CommercialProductFieldLabelsTranslations = Record<
  Exclude<
    MaterializedFieldKey,
    | 'name'
    | 'description'
    | 'price'
    | 'settlement'
    | 'participants'
    | 'participantsMin'
    | 'participantsMax'
    | 'duration'
    | 'facilitators'
    | 'frequency'
    | 'cooperationLength'
    | 'meetingCount'
    | 'includedAddons'
  >,
  string
>;
