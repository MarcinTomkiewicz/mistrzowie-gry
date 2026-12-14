import { duplicateCatalogDefinitionIndex, isCatalogDescriptionContent } from '../../domain/commercial-catalog/catalog-descriptions';
import { hasDuplicateActiveCatalogNames, isCatalogName } from '../../domain/commercial-catalog/catalog-names';
import { isCatalogSettlementPartyName } from '../../domain/commercial-catalog/catalog-settlement-parties';
import type { EdgeObjectReaderResult, EdgeReader, EdgeReaderMap } from '../../types/edge-contract';
import {
  CATALOG_MAX_DICTIONARY_NAME, CATALOG_MAX_INTEGER, CATALOG_MAX_TEXT, type CatalogDescription,
} from '../../types/commercial-catalog';
import {
  assertEdgeContract,
  createEdgeArrayReader,
  createEdgeNullableReader,
  readEdgeBoolean,
  readEdgeNonNegativeInteger,
  readEdgeObject,
  readEdgeString,
} from '../../utils/edge-contract';
import { exactKeys } from '../../utils/is-record';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';

export function catalogOptionalObject<const T extends EdgeReaderMap>(
  fields: T,
): EdgeReader<Partial<EdgeObjectReaderResult<T>>> {
  const entries = Object.entries(fields);
  const keys = Object.keys(fields);
  return (value, path) => {
    const source = readEdgeObject(value, path);
    assertEdgeContract(exactKeys(source, [], keys), path, keys.join(', '));
    for (const [key, read] of entries) {
      if (Object.hasOwn(source, key)) read(source[key], `${path}.${key}`);
    }
    return source as Partial<EdgeObjectReaderResult<T>>;
  };
}

export function catalogUniqueArray<T, K>(read: EdgeReader<T>, key: (entry: T) => K): EdgeReader<T[]> {
  const readArray = createEdgeArrayReader(read);
  return (value, path) => {
    const entries = readArray(value, path);
    assertEdgeContract(new Set(entries.map(key)).size === entries.length, path, 'unique catalog entries');
    return entries;
  };
}

export function readCatalogId(value: unknown, path: string): string {
  const id = readEdgeString(value, path);
  assertEdgeContract(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id), path, 'a catalog UUID');
  return id;
}

export const readCatalogSettlementPartyIds = catalogUniqueArray(readCatalogId, (id) => id);

export function readCatalogSettlementPartyName(value: unknown, path: string): string {
  const name = readEdgeString(value, path);
  assertEdgeContract(isCatalogSettlementPartyName(name), path, 'a settlement party name');
  return name;
}

export function readFingerprint(value: unknown, path: string): string {
  const fingerprint = readEdgeString(value, path);
  assertEdgeContract(/^[0-9a-f]{32}$/.test(fingerprint), path, 'a catalog fingerprint');
  return fingerprint;
}

export const readNullableFingerprint = createEdgeNullableReader(readFingerprint);

export function readCatalogRevision(value: unknown, path: string): number {
  const revision = readEdgeNonNegativeInteger(value, path);
  assertEdgeContract(Number.isSafeInteger(revision), path, 'a safe integer revision');
  return revision;
}

export function readCatalogPosition(value: unknown, path: string): number {
  const integer = readEdgeNonNegativeInteger(value, path);
  assertEdgeContract(integer <= CATALOG_MAX_INTEGER, path, 'a 32-bit integer');
  return integer;
}

export function readCatalogPositive(value: unknown, path: string): number {
  const integer = readCatalogPosition(value, path);
  assertEdgeContract(integer > 0, path, 'a positive integer');
  return integer;
}

export function readCatalogText(value: unknown, path: string): string {
  const text = readEdgeString(value, path);
  assertEdgeContract(text.trim().length > 0 && [...text].length <= CATALOG_MAX_TEXT, path, 'catalog text');
  return text;
}

export const readCatalogNullableId = createEdgeNullableReader(readCatalogId);
export const readCatalogNullableCount = createEdgeNullableReader(readCatalogPositive);
export const readCatalogNullableText = createEdgeNullableReader(readCatalogText);

export function readCatalogNull(value: unknown, path: string): null {
  assertEdgeContract(value === null, path, 'null');
  return value;
}

export function readCatalogDictionaryName(value: unknown, path: string): string {
  const name = readEdgeString(value, path);
  assertEdgeContract(isCatalogName(name, CATALOG_MAX_DICTIONARY_NAME), path, 'a catalog dictionary name');
  return name;
}

const descriptionFields = {
  id: readCatalogId,
  name: readCatalogDictionaryName,
  content: (value: unknown, path: string) => {
    assertEdgeContract(isCatalogDescriptionContent(value), path, 'RichContent with exactly one untitled section');
    return value;
  },
  archived: readEdgeBoolean,
};
export const readMaterializedDescriptions = catalogUniqueArray(createStrictEdgeObjectReader(descriptionFields), ({ id }) => id);
const readDescriptions = catalogUniqueArray(createStrictEdgeObjectReader({
  ...descriptionFields, definitionId: readCatalogNullableId,
}), ({ id }) => id);

export function readCatalogDescriptions(value: unknown, path: string): CatalogDescription[] {
  const descriptions = readDescriptions(value, path);
  assertEdgeContract(duplicateCatalogDefinitionIndex(descriptions) === -1, path, 'one active description per definition');
  assertEdgeContract(!hasDuplicateActiveCatalogNames(descriptions), path, 'unique active description names');
  return descriptions;
}
