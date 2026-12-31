export const CATALOG_PROMOTION_KINDS = ['amount', 'percent'] as const;
export const CATALOG_PROMOTION_SCOPES = [
  'once',
  'months',
  'whole_term',
] as const;

export type CatalogServiceFacts = {
  participants: number | null;
  facilitators: number | null;
  groupSizes: number[] | null;
};

export type CatalogPromotion = {
  kind: (typeof CATALOG_PROMOTION_KINDS)[number];
  value: number;
  scope: (typeof CATALOG_PROMOTION_SCOPES)[number];
  months: number | null;
  startMonth: string | null;
};
