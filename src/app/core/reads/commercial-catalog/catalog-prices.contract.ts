import { ACTUAL_COST_BASES, PRICE_TYPES } from '../../configs/price.config';
import { isReferenceSource, tierUnit, validCatalogTierSequence } from '../../domain/commercial-catalog/catalog-prices';
import {
  CATALOG_BILLING_PERIODS, CATALOG_CHARGE_MODES, CATALOG_MAX_AMOUNT, CATALOG_MAX_PRICES,
  CATALOG_PRICE_PERCENTAGE_BASES, CATALOG_PRICE_STATUSES, CATALOG_PRICE_UNITS, CATALOG_TIER_SOURCES,
  type CatalogPriceEntry, type CatalogResolvedPriceEntry,
} from '../../types/commercial-catalog';
import type { Price } from '../../types/price';
import {
  assertEdgeContract, createEdgeLiteralReader, createEdgeNullableReader,
  readEdgeBoolean, readEdgeLiteral, readEdgeObject,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import {
  catalogOptionalObject, catalogUniqueArray, readCatalogId, readCatalogNull, readCatalogNullableCount,
  readCatalogNullableText, readCatalogPositive, readCatalogText,
} from './catalog-fields';
import { readCatalogFrequency } from './catalog-service-parameters.contract';

const moneyFields = {
  currency: createEdgeLiteralReader(['PLN']),
  unit: createEdgeLiteralReader(CATALOG_PRICE_UNITS),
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
  basis: createEdgeLiteralReader(CATALOG_PRICE_PERCENTAGE_BASES),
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
    case 'range': {
      const price = readRangePrice(value, path);
      assertEdgeContract(price.minAmount <= price.maxAmount, path, 'an ordered amount range');
      return price;
    }
    case 'percentage': {
      const price = readPercentagePrice(value, path);
      const { minValue, maxValue } = price;
      assertEdgeContract(price.value === null
        ? minValue !== null && maxValue !== null && minValue <= maxValue
        : minValue === null && maxValue === null, path, 'one percentage or an ordered range');
      return price;
    }
    case 'actual_cost':
      return readActualCost(value, path);
    case 'custom_quote':
      return readQuote(value, path);
  }
}

export function readAmount(value: unknown, path: string): number {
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

const identity = { id: readCatalogId, label: readCatalogNullableText };
const pricedFields = {
  ...identity,
  price: readPrice,
  primary: readEdgeBoolean,
  billingPeriod: createEdgeNullableReader(createEdgeLiteralReader(CATALOG_BILLING_PERIODS)),
  quantityRange: createEdgeNullableReader(createStrictEdgeObjectReader({
    source: createEdgeLiteralReader(CATALOG_TIER_SOURCES),
    min: readCatalogPositive,
    max: readCatalogNullableCount,
  })),
  chargeMode: createEdgeLiteralReader(CATALOG_CHARGE_MODES.filter((mode) => mode !== 'reference')),
  status: createEdgeLiteralReader(CATALOG_PRICE_STATUSES),
  parameters: catalogOptionalObject({
    durationMinutes: readCatalogPositive,
    meetingCount: readCatalogPositive,
    frequency: readCatalogFrequency,
  }),
};
const readPricedEntry = createStrictEdgeObjectReader(pricedFields);
const readPlannedWithoutAmount = createStrictEdgeObjectReader({
  ...pricedFields,
  price: readCatalogNull,
  chargeMode: createEdgeLiteralReader(['selected']),
  primary: createEdgeLiteralReader([false]),
  status: createEdgeLiteralReader(['planned']),
  quantityRange: readCatalogNull,
});

const referenceFields = {
  ...identity,
  chargeMode: createEdgeLiteralReader(['reference']),
  primary: createEdgeLiteralReader([false]),
  billingPeriod: createEdgeLiteralReader(['session']),
  quantityRange: readCatalogNull,
  status: createEdgeLiteralReader(['active']),
  parameters: createStrictEdgeObjectReader({}),
};
const readReference = createStrictEdgeObjectReader({
  ...referenceFields,
  price: readCatalogNull,
  referenceCalculation: createStrictEdgeObjectReader({
    sourceVariantId: readCatalogId,
    method: createEdgeLiteralReader(['per_meeting']),
  }),
});
const readResolvedReference = createStrictEdgeObjectReader({
  ...referenceFields,
  price: (value: unknown, path: string) => {
    const price = readPrice(value, path);
    assertEdgeContract(price.type === 'fixed' && price.unit === 'session', path, 'a resolved session price');
    return price;
  },
});

export function readNonReference(value: unknown, path: string) {
  const entry = readPricedEntry(value, path);
  const { chargeMode, price, quantityRange: range, parameters, status, primary, billingPeriod } = entry;
  if (chargeMode === 'selected') {
    assertEdgeContract(range === null && (status === 'active' || !primary), path, 'a selected price');
  } else {
    assertEdgeContract(status === 'active' && price.type === 'fixed' && billingPeriod !== null &&
      range !== null && (range.max === null || range.max >= range.min) && !Object.keys(parameters).length &&
      (chargeMode === 'flat' || price.unit === tierUnit(range.source)), path, 'a fixed tier price');
  }
  return entry;
}

const readRawEntries = catalogUniqueArray((value, path): CatalogPriceEntry =>
  readEdgeObject(value, path)['chargeMode'] === 'reference'
    ? readReference(value, path) : readNonReference(value, path), ({ id }) => id);

function readResolvedEntry(value: unknown, path: string): CatalogResolvedPriceEntry {
  return readEdgeObject(value, path)['chargeMode'] === 'reference'
    ? readResolvedReference(value, path) : readNonReference(value, path);
}

const readResolvedEntries = catalogUniqueArray(readResolvedEntry, ({ id }) => id);

export const readMaterializedPrices = catalogUniqueArray(
  (value, path) => readEdgeObject(value, path)['price'] === null
    ? readPlannedWithoutAmount(value, path) : readResolvedEntry(value, path),
  ({ id }) => id,
);

export function readCatalogPrices(value: unknown, path: string): CatalogPriceEntry[] {
  const prices = readRawEntries(value, path);
  assertEdgeContract(prices.length <= CATALOG_MAX_PRICES, path, 'at most 200 price entries');
  const sources = new Set(prices.filter(isReferenceSource).map(({ id }) => id));
  assertEdgeContract(prices.every((entry) => entry.chargeMode !== 'reference' ||
    sources.has(entry.referenceCalculation.sourceVariantId)), path, 'references to active package or monthly variants');
  const tiers = prices.flatMap(({ chargeMode, billingPeriod, quantityRange }) => quantityRange ? [{
    chargeMode, billingPeriod, tierSource: quantityRange.source, tierMin: quantityRange.min, tierMax: quantityRange.max,
  }] : []);
  assertEdgeContract(!tiers.length || (tiers.length === prices.length && validCatalogTierSequence(tiers)),
    path, 'contiguous tiers with a common source and period');
  return prices;
}

export function readResolvedCatalogPrices(value: unknown, path: string): CatalogResolvedPriceEntry[] {
  const prices = readResolvedEntries(value, path);
  assertEdgeContract(prices.length <= CATALOG_MAX_PRICES, path, 'at most 200 resolved price entries');
  return prices;
}
