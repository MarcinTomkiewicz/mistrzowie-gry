export function isCatalogName(name: string, maxLength: number): boolean {
  return name.length > 0 && name === name.trim() && [...name].length <= maxLength &&
    !/\p{Cc}/u.test(name);
}

export function hasDuplicateActiveCatalogNames(entries: readonly { name: string; archived: boolean }[]): boolean {
  const activeNames = entries.filter(({ archived }) => !archived)
    .map(({ name }) => name.trim().toLowerCase()).filter(Boolean);
  return new Set(activeNames).size !== activeNames.length;
}
