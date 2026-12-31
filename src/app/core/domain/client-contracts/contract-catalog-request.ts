import { CONFIGURATION_LIMITS } from '../../configs/client-contracts.config.ts';
import type { CatalogServiceFacts } from '../../types/catalog-agreement.ts';
import {
  CATALOG_LOGISTICS_SOURCES,
  CATALOG_TIER_SOURCES,
} from '../../types/commercial-catalog.ts';
import type {
  AgreementLineRequest,
  ContractCatalogTermsRequest,
  IncludedPlacement,
  MealDay,
} from '../../types/contract-catalog-request.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { isCatalogServiceFacts } from '../commercial-catalog/catalog-agreement.ts';
import {
  isAgreementLineRequest,
  isIncludedPlacement,
  isMealDay,
  isNullableRequestId,
} from './contract-catalog-line-request.ts';

function matchesProductQuantity(
  line: AgreementLineRequest,
  facts: CatalogServiceFacts,
): boolean {
  const { quantity, quantitySource: source, priceVariantId } = line;
  if (
    quantity <= 0 ||
    source === 'person_days' ||
    source === 'vehicle_kilometers'
  )
    return false;
  if (priceVariantId === null) {
    if (
      !CATALOG_TIER_SOURCES.some((t) => t === source) ||
      line.billingPeriod === 'one_time'
    )
      return false;
  } else if (source === 'participants_per_facilitator') return false;
  if (source === 'manual' && !Number.isInteger(quantity)) return false;
  if (source === 'participants') {
    const count =
      facts.participants ??
      facts.groupSizes?.reduce((sum, size) => sum + size, 0);
    return count === undefined || count === quantity;
  }
  if (source === 'facilitators') {
    const count = facts.facilitators ?? facts.groupSizes?.length;
    return count === undefined || count === quantity;
  }
  return true;
}

function hasConsistentPlacements(
  request: ContractCatalogTermsRequest,
): boolean {
  const product = request.productId?.toLowerCase();
  const ordinary = new Set<string>();
  const included = new Set<string>();
  const rows = new Set<string>();
  const days = new Set<string>();
  let baseFound = false;
  let grouped: boolean | undefined;

  function place({ groupId, rowId }: IncludedPlacement | MealDay): boolean {
    // The configuration either binds every add-on row or binds none.
    grouped ??= groupId !== null;
    if (groupId === null || rowId === null) return !grouped;
    const key = groupId + '/' + rowId.toLowerCase();
    if (!grouped || rows.has(key)) return false;
    rows.add(key);
    return true;
  }

  for (const line of request.lines) {
    const id = line.itemId.toLowerCase();
    if (id === product) {
      if (
        baseFound ||
        line.groupId !== null ||
        !matchesProductQuantity(line, request.serviceFacts)
      )
        return false;
      baseFound = true;
    } else {
      if (line.groupId === null || !place(line)) return false;
      ordinary.add(id);
    }
  }
  if (baseFound !== (product !== undefined)) return false;
  for (const placement of request.includedPlacements) {
    const id = placement.itemId.toLowerCase();
    if (
      id === product ||
      ordinary.has(id) ||
      included.has(id) ||
      !place(placement)
    )
      return false;
    included.add(id);
  }
  for (const line of request.logisticsLines) {
    const id = line.itemId.toLowerCase();
    if (
      id === product ||
      ordinary.has(id) ||
      included.has(id) ||
      !place(line) ||
      line.quantity <= 0 ||
      line.quantitySource === 'person_days' ||
      !CATALOG_LOGISTICS_SOURCES.some(
        (source) => source === line.quantitySource,
      )
    )
      return false;
  }
  for (const meal of request.mealDays) {
    const key = meal.personKey.toLowerCase() + '/' + meal.serviceDate;
    if (days.has(key) || !place(meal)) return false;
    days.add(key);
  }
  return true;
}

function fitsTermsRequest(request: ContractCatalogTermsRequest): boolean {
  // Validated numbers are already in decimal notation. jsonb::text adds a space
  // after structural commas and colons, including those in nested promotions.
  let spaces = 0;
  const json = JSON.stringify(request, (_key, value: unknown) => {
    if (Array.isArray(value)) spaces += Math.max(value.length - 1, 0);
    else if (isRecord(value)) spaces += 2 * Object.keys(value).length - 1;
    return value;
  });
  return (
    new TextEncoder().encode(json).byteLength + spaces <=
    CONFIGURATION_LIMITS.bytes
  );
}

function isRequestArray<T>(
  value: unknown,
  valid: (item: unknown) => item is T,
): value is T[] {
  if (!Array.isArray(value)) return false;
  for (const item of value) if (!valid(item)) return false;
  return true;
}

function hasTermsFields(value: unknown): value is ContractCatalogTermsRequest {
  if (
    !isRecord(value) ||
    !exactKeys(value, [
      'productId',
      'dependencyFingerprint',
      'lines',
      'serviceFacts',
      'includedPlacements',
      'logisticsLines',
      'logisticsPolicyId',
      'mealDays',
    ])
  )
    return false;
  const {
    productId,
    dependencyFingerprint,
    lines,
    serviceFacts,
    includedPlacements,
    logisticsLines,
    logisticsPolicyId,
    mealDays,
  } = value;
  return (
    isNullableRequestId(productId) &&
    typeof dependencyFingerprint === 'string' &&
    /^[0-9a-f]{32}$/u.test(dependencyFingerprint) &&
    isCatalogServiceFacts(serviceFacts) &&
    isRequestArray(lines, isAgreementLineRequest) &&
    isRequestArray(includedPlacements, isIncludedPlacement) &&
    isRequestArray(logisticsLines, isAgreementLineRequest) &&
    isNullableRequestId(logisticsPolicyId) &&
    isRequestArray(mealDays, isMealDay) &&
    (logisticsPolicyId === null) === (mealDays.length === 0)
  );
}

export function isContractCatalogTermsRequest(
  value: unknown,
): value is ContractCatalogTermsRequest {
  return (
    hasTermsFields(value) &&
    fitsTermsRequest(value) &&
    hasConsistentPlacements(value)
  );
}
