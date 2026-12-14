import type { CatalogPolicy } from './commercial-catalog';
import type { MaterializedPrice, MaterializedReference } from './commercial-materialized';
import type { RichContent } from './rich-content';

export type CommercialPriceGroup = {
  id: string;
  name: string | null;
  policy: CatalogPolicy | null;
  unitDurationMinutes: number | null;
  entries: MaterializedPrice[];
  mealPolicies?: MaterializedReference['mealPolicies'];
};

export type CommercialProductFieldPresentation =
  | { type: 'text'; value: string }
  | { type: 'rich_content'; value: RichContent | null }
  | { type: 'prices'; value: CommercialPriceGroup[] };
