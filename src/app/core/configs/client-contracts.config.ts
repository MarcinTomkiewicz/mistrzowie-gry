export const CONTRACT_FAMILY_KEY = /^[a-z][a-z0-9_]{0,63}$/u;
export const CONFIGURATION_LIMITS = {
  pages: 100, fields: 200, placements: 1000, options: 100, bytes: 1_048_576,
  groups: 200, rows: 100, outputPages: 200,
} as const;
export const CONTRACT_CALCULATION_LIMITS = { depth: 8, nodes: 63, minConcatParts: 2, maxConcatParts: 16 } as const;
export const CONTRACT_NUMERIC_LIMIT = 1_000_000_000_000;
export const CONTRACT_FIELD_ID = /^[a-z][a-zA-Z0-9_]{0,63}$/u;
export const CONTRACT_OPTION_VALUE = /^[a-z0-9][a-z0-9_-]{0,63}$/u;
export const CONTRACT_CALCULATION_CONSTANT = /^-?(0|[1-9][0-9]{0,12})(\.[0-9]{1,4})?$/u;
export const CONTRACT_PDF_SHA256 = /^[a-f0-9]{64}$/;
export const CONTRACT_AGREEMENT_STORAGE_PATH = /^agreements\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.pdf$/;
export const CONTRACT_AGREEMENT_FILENAME = /^[^/\\\p{Cc}]+ - umowa - \d{2}\.\d{2}\.\d{4}\.pdf$/u;
export const CONTRACT_SIGNED_AGREEMENT_FILENAME = /^[^/\\\p{Cc}]+ - umowa-podpisana - \d{2}\.\d{2}\.\d{4}\.pdf$/u;
export const CONTRACT_TEMPLATE_PDF_MAX_BYTES = 26_214_400;
export const MAX_CONTRACT_DECIMAL_PLACES = 4;
export const CONTRACT_CONSTANT_SCALE = 10n ** BigInt(MAX_CONTRACT_DECIMAL_PLACES);
export const CONTRACT_LABEL_LIMIT = 200;
export const CONTRACT_TEXT_LIMIT = 5000;
export const CONTRACT_PDF_LIMITS = { minDimension: 0.01, maxDimension: 14400, minFont: 1, maxFont: 144 } as const;
