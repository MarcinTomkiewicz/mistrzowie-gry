import type { Price } from './price';
import type { RichContent } from './rich-content';

export type CommercialProductKind = 'product' | 'addon';

export type CommercialProductPrice = {
  price: Price;
  label: string | null;
  primary: boolean;
};

export type CommercialSessionCount =
  | { mode: 'not_applicable'; count: null }
  | { mode: 'total'; count: number }
  | { mode: 'per_month'; count: number };

export type CommercialFrequency =
  | { mode: 'not_applicable' | 'one_time'; count: null }
  | { mode: 'weekly' | 'monthly'; count: number };

export type CommercialCooperationLength =
  | { mode: 'not_applicable' | 'one_time'; semesters: null }
  | { mode: 'exact' | 'minimum'; semesters: number };

export type CommercialProductFieldKey =
  | 'name'
  | 'description'
  | 'price'
  | 'primaryPrices'
  | 'variantPrices'
  | 'duration'
  | 'participants'
  | 'participantsMin'
  | 'participantsMax'
  | 'participantsPerFacilitatorMax'
  | 'sessions'
  | 'frequency'
  | 'cooperationLength'
  | 'meetingCount'
  | 'facilitatorCount'
  | 'tableCount'
  | 'includedAddons'
  | 'settlement'
  | 'participantPrice'
  | 'facilitatorPrice';

export type CommercialRenderDuration =
  | { mode: 'standard'; minutes: number }
  | { mode: 'custom'; minutes: number }
  | { mode: 'not_applicable'; minutes: null };

export type CommercialRenderParticipants =
  | {
      mode: 'standard';
      min: null;
      max: number;
      perFacilitatorMax: null;
    }
  | {
      mode: 'custom';
      min: number | null;
      max: number | null;
      perFacilitatorMax: number | null;
    }
  | {
      mode: 'not_applicable';
      min: null;
      max: null;
      perFacilitatorMax: null;
    };

export type CommercialRenderProduct = {
  id: string;
  position: number;
  kind: CommercialProductKind;
  name: string;
  description: RichContent | null;
  prices: CommercialProductPrice[];
  duration: CommercialRenderDuration;
  participants: CommercialRenderParticipants;
  sessions: CommercialSessionCount;
  frequency: CommercialFrequency;
  cooperationLength: CommercialCooperationLength;
  meetingCountMin: number | null;
  meetingCountMax: number | null;
  facilitatorCount: number | null;
  tableCount: number | null;
  settlement: string | null;
  includedAddons: CommercialIncludedAddon[];
  participantPrice: Price | null;
  facilitatorPrice: Price | null;
  participantsMin: number | null;
  participantsMax: number | null;
};

export type CommercialIncludedAddon = {
  id: string;
  name: string;
};
