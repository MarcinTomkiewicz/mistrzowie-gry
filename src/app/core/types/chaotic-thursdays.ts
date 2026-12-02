export type ChaoticThursdaysLoadError =
  | { kind: 'no-editions' | 'invalid-default' | 'grouped-rpc' }
  | { kind: 'occurrences' | 'program'; cause?: unknown };
