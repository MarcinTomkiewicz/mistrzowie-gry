import { isActiveMealTariff } from '../../domain/commercial-catalog/catalog-prices';
import {
  CATALOG_TAX_MODES,
  type CatalogPolicy,
} from '../../types/commercial-catalog';
import type {
  AgreementSource,
  MealAllowance,
} from '../../types/contract-catalog-line';
import type {
  ContractCatalogSnapshot,
  ContractCatalogTerms,
  IncludedEntitlement,
} from '../../types/contract-catalog-terms';
import {
  assertEdgeContract,
  createEdgeArrayReader,
  createEdgeLiteralReader,
} from '../../utils/edge-contract';
import { equalJson } from '../../utils/equal-json';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { readCatalogServiceFacts } from '../commercial-catalog/catalog-agreement.contract';
import {
  catalogUniqueArray,
  readCatalogId,
  readCatalogDictionaryName,
  readCatalogNullableCount,
  readCatalogNullableId,
  readCatalogPositive,
  readFingerprint,
} from '../commercial-catalog/catalog-fields';
import { readCatalogPolicy } from '../commercial-catalog/catalog-items.contract';
import { readContractRevision } from './admin-contract-templates.contract';
import { contractCatalogIdentityFields } from './contract-catalog-context.contract';
import { readResolvedAgreementLine } from './contract-catalog-line.contract';
import {
  assertPrefillRows,
  readCatalogPrefill,
} from './contract-catalog-prefill.contract';
import { readSelectedVariant } from './contract-catalog-source.contract';
import { readNullableTotal } from './contract-catalog-values.contract';

function includedPolicy(
  policy: CatalogPolicy,
): policy is IncludedEntitlement['policy'] {
  return policy.availability === 'included' && policy.includedQuantity !== null;
}
const readEntitlement = createStrictEdgeObjectReader({
  addonId: readCatalogId,
  name: readCatalogDictionaryName,
  policy: (value: unknown, path: string) => {
    const policy = readCatalogPolicy(value, path);
    assertEdgeContract(
      includedPolicy(policy),
      path,
      'an included quantity policy',
    );
    return policy;
  },
  categoryRuleId: readCatalogNullableId,
  productRuleId: readCatalogNullableId,
  quantity: readCatalogPositive,
  referenceTotal: readNullableTotal,
  payableTotal: createEdgeLiteralReader([0]),
  includedWorkMinutes: readNullableTotal,
  priceVariant: readSelectedVariant,
  unitDurationMinutes: readCatalogNullableCount,
});

const readSnapshot = createStrictEdgeObjectReader({
  ...contractCatalogIdentityFields,
  familyRevision: readContractRevision,
  categoryId: readCatalogId,
  categoryName: readCatalogDictionaryName,
  taxDisplayMode: createEdgeLiteralReader(CATALOG_TAX_MODES),
  catalogRevision: readContractRevision,
  serviceFacts: readCatalogServiceFacts,
  logisticsPolicyId: readCatalogNullableId,
  includedEntitlements: catalogUniqueArray(
    readEntitlement,
    (entry) => entry.addonId,
  ),
  lines: createEdgeArrayReader(readResolvedAgreementLine),
  prefill: readCatalogPrefill,
});

function assertEntitlements(
  { includedEntitlements, lines }: ContractCatalogSnapshot,
  path: string,
) {
  const remaining = new Map(
    includedEntitlements.map((entry) => [entry.addonId, entry]),
  );
  for (const {
    values,
    itemId,
    sourceDefinition: source,
    selectedVariant,
  } of lines) {
    if (!values.isIncluded) continue;
    const entry = remaining.get(itemId);
    assertEdgeContract(
      entry !== undefined &&
        source.kind === 'addon' &&
        entry.name === values.itemName &&
        equalJson(entry.policy, source.data.addonPolicy) &&
        entry.categoryRuleId === source.categoryRuleId &&
        entry.productRuleId === source.productRuleId &&
        entry.quantity === values.quantity &&
        entry.referenceTotal === values.referenceTotal &&
        entry.includedWorkMinutes === values.includedWorkMinutes &&
        entry.unitDurationMinutes === values.durationMinutes &&
        equalJson(entry.priceVariant, selectedVariant),
      path,
      'one matching entitlement per included line',
    );
    remaining.delete(itemId);
  }
  assertEdgeContract(!remaining.size, path, 'no unassigned entitlements');
}

function assertMeals(
  { logisticsPolicyId, lines }: ContractCatalogSnapshot,
  sources: Map<string, AgreementSource>,
  path: string,
) {
  const days = new Set<string>();
  let policy: MealAllowance['policy'] | undefined;
  for (const { mealAllowance: meal } of lines) {
    if (!meal) continue;
    const key = meal.personKey + '/' + meal.serviceDate;
    assertEdgeContract(
      meal.policy.id === logisticsPolicyId &&
        (!policy || equalJson(policy, meal.policy)) &&
        !days.has(key),
      path,
      'one active policy and distinct person-days',
    );
    policy = meal.policy;
    days.add(key);
  }
  assertEdgeContract(
    !!policy === (logisticsPolicyId !== null),
    path,
    'a policy exactly when meals are present',
  );
  // Other bands may refer to tariffs not selected in this snapshot.
  for (const band of policy?.data.mealBands ?? []) {
    const item = sources.get(band.itemId);
    assertEdgeContract(
      !item ||
        ('logisticsPurpose' in item &&
          isActiveMealTariff(item.data, band.priceVariantId)),
      path,
      'active tariff variants for available meal bands',
    );
  }
}

function assertSources(
  { productId, categoryId, lines, constants }: ContractCatalogSnapshot,
  path: string,
) {
  const sources = new Map<string, AgreementSource>();
  let baseProductId: string | null = null;
  const descriptions: string[] = [];
  for (const line of lines) {
    const source = line.sourceDefinition;
    if (source.kind === 'product') {
      assertEdgeContract(
        baseProductId === null &&
          source.id === productId &&
          source.categoryId === categoryId,
        path,
        'one selected product from the snapshot category',
      );
      baseProductId = source.id;
    } else {
      assertEdgeContract(
        productId !== null || source.productRuleId === null,
        path,
        'product rules only with a selected product',
      );
    }
    const previous = sources.get(source.id);
    assertEdgeContract(
      !previous || equalJson(previous, source),
      path,
      'one source definition per item',
    );
    sources.set(source.id, source);
    if (line.values.descriptionText !== null)
      descriptions.push(line.values.descriptionText);
  }
  assertEdgeContract(
    baseProductId === productId,
    path,
    'the base line for the selected product',
  );
  assertEdgeContract(
    constants.every(({ token }) =>
      descriptions.some((content) => content.includes('[' + token + ']')),
    ),
    path,
    'constants referenced by selected descriptions',
  );
  return sources;
}

export function readContractCatalogSnapshot(
  value: unknown,
  path: string,
): ContractCatalogSnapshot {
  const snapshot = readSnapshot(value, path);
  const sources = assertSources(snapshot, path);
  assertEntitlements(snapshot, path);
  assertMeals(snapshot, sources, path);
  assertPrefillRows(snapshot.prefill, snapshot.lines, path + '.prefill');
  return snapshot;
}

export const readContractCatalogTerms = createStrictEdgeObjectReader({
  snapshot: readContractCatalogSnapshot,
  fingerprint: readFingerprint,
}) satisfies (value: unknown, path: string) => ContractCatalogTerms;
