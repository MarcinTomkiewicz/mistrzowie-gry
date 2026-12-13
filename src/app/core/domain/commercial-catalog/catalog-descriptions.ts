import type {
  CatalogDescription, CatalogDescriptionRequirement, CatalogDescriptionTarget, CatalogDocument, CatalogItem,
} from '../../types/commercial-catalog';
import { exactKeys, isRecord } from '../../utils/is-record';
import { isRichContent } from '../rich-content/rich-content.guard';

export function hasValidCatalogDescriptionScope(
  entry: CatalogDescriptionTarget & Pick<CatalogDescriptionRequirement, 'kind' | 'required'>,
): entry is CatalogDescriptionRequirement {
  return entry.kind === 'product' || entry.scope !== 'category';
}

export function catalogDescriptionRequirementKey(
  kind: CatalogDescriptionRequirement['kind'], { scope, targetId }: CatalogDescriptionTarget,
): string {
  return `${kind}:${scope}:${targetId}`;
}

export function isCatalogDescriptionItemTarget(
  item: CatalogItem | undefined, kind: CatalogDescriptionRequirement['kind'],
): boolean {
  return item?.kind === kind && !item.data.archived && item.data.classification !== 'logistics';
}

export function hasActiveCatalogDescriptionReference(draft: Readonly<CatalogDocument>, id: string): boolean {
  const linked = (description: CatalogDescription) => !description.archived && description.definitionId === id;
  return draft.items.some(({ data }) => !data.archived && data.descriptions.some(linked)) ||
    draft.rules.some(({ data }) => !data.archived && data.overrides.descriptions?.some(linked));
}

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
