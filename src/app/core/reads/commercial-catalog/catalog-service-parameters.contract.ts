import { isCatalogName } from '../../domain/commercial-catalog/catalog-names';
import { isCatalogParameterRange } from '../../domain/commercial-catalog/catalog-service-presets';
import {
  CATALOG_COOPERATION_MODES, CATALOG_COOPERATION_UNITS, CATALOG_FREQUENCY_UNITS,
  CATALOG_MAX_SERVICE_PRESET_NAME, CATALOG_PARAMETER_MODES, CATALOG_SERVICE_PRESET_KINDS,
  type CatalogParameterSelection, type CatalogServicePreset, type CatalogServicePresetKind, type CatalogServiceValues,
} from '../../types/catalog-service-parameters';
import type { EdgeReader } from '../../types/edge-contract';
import {
  assertEdgeContract, createEdgeLiteralReader, createEdgeNullableReader, readEdgeBoolean, readEdgeLiteral,
  readEdgeObject, readEdgeString,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { readCatalogId, readCatalogNullableCount, readCatalogNullableId, readCatalogPosition, readCatalogPositive } from './catalog-fields';

const readRangeShape = createStrictEdgeObjectReader({
  min: readCatalogNullableCount,
  max: readCatalogNullableCount,
});

function readRange(value: unknown, path: string) {
  const range = readRangeShape(value, path);
  assertEdgeContract(isCatalogParameterRange(range), path, 'an ordered range with at least one bound');
  return range;
}

export const readCatalogFrequency = createStrictEdgeObjectReader({
  count: readCatalogPositive,
  interval: readCatalogPositive,
  unit: createEdgeLiteralReader(CATALOG_FREQUENCY_UNITS),
});

const readCooperationLength = createStrictEdgeObjectReader({
  mode: createEdgeLiteralReader(CATALOG_COOPERATION_MODES),
  count: readCatalogPositive,
  unit: createEdgeLiteralReader(CATALOG_COOPERATION_UNITS),
});

const readMeetingsShape = createStrictEdgeObjectReader({
  meetingCount: readCatalogNullableCount,
  frequency: createEdgeNullableReader(readCatalogFrequency),
  cooperationLength: createEdgeNullableReader(readCooperationLength),
});

function readMeetings(value: unknown, path: string) {
  const meetings = readMeetingsShape(value, path);
  assertEdgeContract(Object.values(meetings).some((field) => field !== null), path, 'nonempty meeting parameters');
  return meetings;
}

function catalogSelectionReader<T>(readValue: EdgeReader<T>): EdgeReader<CatalogParameterSelection<T>> {
  const readShape = createStrictEdgeObjectReader({
    mode: createEdgeLiteralReader(CATALOG_PARAMETER_MODES),
    presetId: readCatalogNullableId,
    value: createEdgeNullableReader(readValue),
  });
  return (value, path) => {
    const { mode, presetId, value: parameter } = readShape(value, path);
    switch (mode) {
      case 'preset':
        assertEdgeContract(presetId !== null && parameter === null, path, 'a preset selection');
        return { mode, presetId, value: null };
      case 'custom':
        assertEdgeContract(presetId === null && parameter !== null, path, 'a custom parameter');
        return { mode, presetId, value: parameter };
      case 'not_applicable':
        assertEdgeContract(presetId === null && parameter === null, path, 'an absent parameter');
        return { mode, presetId, value: null };
    }
  };
}

export const catalogParameterFields = {
  duration: catalogSelectionReader(readCatalogPositive),
  participants: catalogSelectionReader(readRange),
  meetings: catalogSelectionReader(readMeetings),
  facilitators: createEdgeNullableReader(readRange),
};

export const readResolvedCatalogParameters = createStrictEdgeObjectReader({
  duration: createEdgeNullableReader(readCatalogPositive),
  participants: createEdgeNullableReader(readRange),
  meetings: createEdgeNullableReader(readMeetings),
  facilitators: createEdgeNullableReader(readRange),
});

function catalogPresetReader<K extends CatalogServicePresetKind>(kind: K, readValue: EdgeReader<CatalogServiceValues[K]>) {
  return createStrictEdgeObjectReader({
    id: readCatalogId,
    kind: createEdgeLiteralReader([kind]),
    data: createStrictEdgeObjectReader({
      name: (value: unknown, path: string) => {
        const name = readEdgeString(value, path);
        assertEdgeContract(isCatalogName(name, CATALOG_MAX_SERVICE_PRESET_NAME), path, 'a service preset name');
        return name;
      },
      position: readCatalogPosition,
      archived: readEdgeBoolean,
      value: readValue,
    }),
  });
}

const readDurationPreset = catalogPresetReader('duration', readCatalogPositive);
const readParticipantsPreset = catalogPresetReader('participants', readRange);
const readMeetingsPreset = catalogPresetReader('meetings', readMeetings);

export function readCatalogServicePreset(value: unknown, path: string): CatalogServicePreset {
  switch (readEdgeLiteral(readEdgeObject(value, path)['kind'], `${path}.kind`, CATALOG_SERVICE_PRESET_KINDS)) {
    case 'duration': return readDurationPreset(value, path);
    case 'participants': return readParticipantsPreset(value, path);
    case 'meetings': return readMeetingsPreset(value, path);
  }
}
