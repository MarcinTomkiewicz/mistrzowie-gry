import type { CatalogDescription } from '../../types/commercial-catalog';
import { exactKeys, isRecord } from '../../utils/is-record';
import { isRichContent } from '../rich-content/rich-content.guard';

export function isCatalogDescriptionContent(value: unknown): value is CatalogDescription['content'] {
  if (!isRecord(value) || !exactKeys(value, ['sections']) || !isRichContent(value)) return false;

  const [section] = value.sections;
  return value.sections.length === 1 && isRecord(section) && exactKeys(section, ['blocks']);
}
