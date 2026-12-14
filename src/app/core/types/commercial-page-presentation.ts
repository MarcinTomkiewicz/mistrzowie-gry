import type { MaterializedPrice } from './commercial-materialized';
import type { RichContent } from './rich-content';

export type CommercialProductFieldPresentation =
  | { type: 'text'; value: string }
  | { type: 'rich_content'; value: RichContent | null }
  | { type: 'addons' }
  | { type: 'prices'; value: MaterializedPrice[] };
