export function isCatalogName(name: string, maxLength: number): boolean {
  return name.length > 0 && name === name.trim() && [...name].length <= maxLength &&
    !/\p{Cc}/u.test(name);
}

type CatalogNamedEntry = { name: string; archived: boolean };

export function findDuplicateActiveCatalogNameIndex(entries: readonly CatalogNamedEntry[]): number {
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

export function hasDuplicateActiveCatalogNames(entries: readonly CatalogNamedEntry[]): boolean {
  return findDuplicateActiveCatalogNameIndex(entries) !== -1;
}
