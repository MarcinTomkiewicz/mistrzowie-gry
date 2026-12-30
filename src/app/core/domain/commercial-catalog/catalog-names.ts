import type { CatalogDescription } from '../../types/commercial-catalog.ts';

export { isTrimmedLabel as isCatalogName } from '../../utils/label-validation.ts';

export function findDuplicateActiveCatalogNameIndex(
  entries: readonly Pick<CatalogDescription, 'name' | 'archived'>[],
): number {
  const names = new Set<string>();
  return entries.findIndex(({ name, archived }) => {
    if (archived) return false;
    const key = name.trim().toLowerCase();
    if (!key) return false;
    if (names.has(key)) return true;
    names.add(key);
    return false;
  });
}

export function hasDuplicateActiveCatalogNames(
  entries: readonly Pick<CatalogDescription, 'name' | 'archived'>[],
): boolean {
  return findDuplicateActiveCatalogNameIndex(entries) !== -1;
}
