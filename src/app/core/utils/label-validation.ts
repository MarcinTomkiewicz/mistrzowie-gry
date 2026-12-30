/** Count Unicode code points and reject control characters independently of whitespace policy. */
export function isBoundedLabelText(value: string, maxLength: number): boolean {
  return (
    value.length > 0 && [...value].length <= maxLength && !/\p{Cc}/u.test(value)
  );
}

export function isTrimmedLabel(name: string, maxLength: number): boolean {
  return name === name.trim() && isBoundedLabelText(name, maxLength);
}
