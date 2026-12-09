import { ACTUAL_COST_BASES, BILLING_UNITS, PERCENTAGE_BASES, PRICE_TYPES } from '../../configs/price.config';
import {
  CATALOG_BILLING_PERIODS, CATALOG_CHARGE_MODES, CATALOG_MAX_AMOUNT, CATALOG_MAX_PRICES,
  CATALOG_PRICE_STATUSES, CATALOG_TIER_SOURCES,
  type CatalogPriceEntry,
} from '../../types/commercial-catalog';
import type { Price } from '../../types/price';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, createEdgeNullableReader,
  readEdgeBoolean, readEdgeLiteral, readEdgeObject,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  catalogOptionalObject, readCatalogId, readCatalogNullableCount,
  readCatalogNullableText, readCatalogPosition, readCatalogPositive, readCatalogText,
} from './catalog-fields';

const moneyFields = {
  currency: createEdgeLiteralReader(['PLN']),
  unit: createEdgeLiteralReader(BILLING_UNITS),
  note: readCatalogNullableText,
};

const readAmountPrice = createStrictEdgeObjectReader({
  type: createEdgeLiteralReader(['fixed', 'from']),
  amount: readAmount,
  ...moneyFields,
});
const readRangePrice = createStrictEdgeObjectReader({
  type: createEdgeLiteralReader(['range']),
  minAmount: readAmount,
  maxAmount: readAmount,
  ...moneyFields,
});
const readPercentagePrice = createStrictEdgeObjectReader({
  type: createEdgeLiteralReader(['percentage']),
  value: createEdgeNullableReader(readPercentage),
  minValue: createEdgeNullableReader(readPercentage),
  maxValue: createEdgeNullableReader(readPercentage),
  basis: createEdgeLiteralReader(PERCENTAGE_BASES),
  note: readCatalogNullableText,
});
const readActualCost = createStrictEdgeObjectReader({
  type: createEdgeLiteralReader(['actual_cost']),
  basis: createEdgeLiteralReader(ACTUAL_COST_BASES),
  note: readCatalogText,
});
const readQuote = createStrictEdgeObjectReader({
  type: createEdgeLiteralReader(['custom_quote']),
  note: readCatalogText,
});

function readPrice(value: unknown, path: string): Price {
  switch (readEdgeLiteral(readEdgeObject(value, path)['type'], `${path}.type`, PRICE_TYPES)) {
    case 'fixed':
    case 'from': {
      const { type, ...data } = readAmountPrice(value, path);
      return type === 'fixed' ? { type: 'fixed', ...data } : { type: 'from', ...data };
    }
    case 'range':
      return readRangePrice(value, path);
    case 'percentage':
      return readPercentagePrice(value, path);
    case 'actual_cost':
      return readActualCost(value, path);
    case 'custom_quote':
      return readQuote(value, path);
  }
}

function readAmount(value: unknown, path: string): number {
  assertEdgeContract(
    typeof value === 'number' && value >= 0 && value <= CATALOG_MAX_AMOUNT && Math.round(value * 100) / 100 === value,
    path, 'a catalog amount',
  );
  return value;
}

function readPercentage(value: unknown, path: string): number {
  assertEdgeContract(typeof value === 'number' && value > 0 && value <= 100, path, 'a percentage in (0, 100]');
  return value;
}

const readPriceEntryShape = createStrictEdgeObjectReader({
  id: readCatalogId,
  price: createEdgeNullableReader(readPrice),
  label: readCatalogNullableText,
  primary: readEdgeBoolean,
  billingPeriod: createEdgeNullableReader(createEdgeLiteralReader(CATALOG_BILLING_PERIODS)),
  quantityRange: createEdgeNullableReader(createStrictEdgeObjectReader({
    source: createEdgeLiteralReader(CATALOG_TIER_SOURCES),
    min: readCatalogPositive,
    max: readCatalogNullableCount,
  })),
  chargeMode: createEdgeLiteralReader(CATALOG_CHARGE_MODES),
  status: createEdgeLiteralReader(CATALOG_PRICE_STATUSES),
  parameters: catalogOptionalObject({
    durationMinutes: readCatalogPositive,
    weeklyMeetings: readCatalogPositive,
    monthlyMeetings: readCatalogPositive,
    programMeetings: readCatalogPositive,
    minTravelMinutes: readCatalogPosition,
    maxTravelMinutes: readCatalogNullableCount,
    baseQuantitySource: createEdgeLiteralReader(['tables']),
  }),
});
const readPriceEntries = createEdgeArrayReader((value, path) => {
  const entry = readPriceEntryShape(value, path);
  assertEdgeContract((entry.price === null) === (entry.chargeMode === 'base_quantity'),
    path, 'a price unless the entry adjusts base quantity');
  return entry;
});

export function readCatalogPrices(value: unknown, path: string): CatalogPriceEntry[] {
  const prices = readPriceEntries(value, path);
  assertEdgeContract(prices.length <= CATALOG_MAX_PRICES && new Set(prices.map(({ id }) => id)).size === prices.length,
    path, 'at most 200 unique price entries');
  return prices;
}
