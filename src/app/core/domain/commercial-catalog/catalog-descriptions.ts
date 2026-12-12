import type { CatalogDescription } from '../../types/commercial-catalog';
import { exactKeys, isRecord } from '../../utils/is-record';
import { isRichContent } from '../rich-content/rich-content.guard';

export function duplicateCatalogDefinitionIndex(
  entries: readonly Pick<CatalogDescription, 'archived' | 'definitionId'>[],
): number {
  const linked = new Set<string>();
  return entries.findIndex(({ archived, definitionId }) => {
    if (archived || definitionId === null) return false;
    if (linked.has(definitionId)) return true;
    linked.add(definitionId);
    return false;
  });
}

export function isCatalogDescriptionContent(value: unknown): value is CatalogDescription['content'] {
  if (!isRecord(value) || !exactKeys(value, ['sections']) || !isRichContent(value)) return false;

  const [section] = value.sections;
  return value.sections.length === 1 && isRecord(section) && exactKeys(section, ['blocks']);
}
