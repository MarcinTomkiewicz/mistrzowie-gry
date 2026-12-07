export function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function exactKeys(
  record: Readonly<Record<string, unknown>>, keys: readonly string[], optional: readonly string[] = [],
): boolean {
  const actual = Object.keys(record);
  return keys.every((key) => Object.prototype.propertyIsEnumerable.call(record, key)) &&
    (optional.length === 0 ? actual.length === keys.length :
      actual.every((key) => keys.includes(key) || optional.includes(key)));
}
