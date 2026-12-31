import { isCatalogTier } from '../../domain/commercial-catalog/catalog-prices';
import { normalizeRichContent } from '../../domain/rich-content/rich-content';
import type { CatalogPriceEntry } from '../../types/commercial-catalog';
import type {
  AgreementSource,
  ResolvedAgreementLine,
  SelectedVariant,
  TierEntry,
} from '../../types/contract-catalog-line';
import type { RichContentBlock } from '../../types/rich-content';
import {
  assertEdgeContract,
  createEdgeNullableReader,
  readEdgeObject,
} from '../../utils/edge-contract';
import { equalJson } from '../../utils/equal-json';
import { assertResolvedCatalogItem } from '../commercial-catalog/catalog-context.contract';
import { readCatalogDescriptions } from '../commercial-catalog/catalog-fields';
import {
  readCatalogResolvedProduct,
  readCatalogResolvedAddon,
  readCatalogResolvedLogistics,
} from '../commercial-catalog/catalog-items.contract';
import {
  readCatalogPrices,
  readNonReference,
} from '../commercial-catalog/catalog-prices.contract';
import { assertPublishedItem } from './contract-catalog-items.contract';

export function readAgreementSource(
  value: unknown,
  path: string,
): AgreementSource {
  const source = readEdgeObject(value, path);
  const item =
    source['kind'] === 'product'
      ? readCatalogResolvedProduct(source, path)
      : Object.hasOwn(source, 'logisticsPurpose')
        ? readCatalogResolvedLogistics(source, path)
        : readCatalogResolvedAddon(source, path);
  assertResolvedCatalogItem(item, path);
  assertPublishedItem(item, path);
  return item;
}

function isSelected(entry: CatalogPriceEntry): entry is SelectedVariant {
  return (
    entry.chargeMode === 'selected' &&
    entry.status === 'active' &&
    entry.quantityRange === null
  );
}

export const readSelectedVariant = createEdgeNullableReader(
  (value: unknown, path: string) => {
    const variant = readNonReference(value, path);
    assertEdgeContract(
      isSelected(variant),
      path,
      'an active selected raw variant',
    );
    return variant;
  },
);

function isTierEntry(entry: CatalogPriceEntry): entry is TierEntry {
  return (
    isCatalogTier(entry.chargeMode) &&
    entry.status === 'active' &&
    entry.price?.type === 'fixed' &&
    entry.quantityRange !== null &&
    entry.billingPeriod !== null &&
    !Object.keys(entry.parameters).length
  );
}

export function readQuantityTiers(value: unknown, path: string): TierEntry[] {
  const tiers = readCatalogPrices(value, path);
  assertEdgeContract(
    tiers.every(isTierEntry),
    path,
    'only active fixed tier entries',
  );
  return tiers;
}

export const readSelectedDescription = createEdgeNullableReader(
  (value: unknown, path: string) => readCatalogDescriptions([value], path)[0],
);

function descriptionTexts(blocks: RichContentBlock[]): string[] {
  return blocks.flatMap((block) =>
    block.type === 'paragraph'
      ? (block.content?.map((node) => node.text) ?? [])
      : block.items.flatMap((item) => [
          ...(item.content?.map((node) => node.text) ?? []),
          ...descriptionTexts(item.blocks ?? []),
        ]),
  );
}

export function assertAgreementSource(
  line: ResolvedAgreementLine,
  path: string,
) {
  const {
    itemId,
    kind,
    sourceDefinition: source,
    descriptionId,
    selectedDescription,
    selectedVariant,
    quantityTiers,
    values,
  } = line;
  const { data, settlementParties } = source;
  const selected =
    descriptionId === null
      ? null
      : data.descriptions.find(
          (entry) => entry.id === descriptionId && !entry.archived,
        );
  assertEdgeContract(
    itemId === source.id &&
      kind === source.kind &&
      data.name === values.itemName &&
      equalJson(selected, selectedDescription) &&
      values.descriptionText ===
        (selectedDescription
          ? descriptionTexts(
              normalizeRichContent(selectedDescription.content).sections[0]
                .blocks,
            ).join('\n')
          : null) &&
      values.settlement ===
        (settlementParties.length
          ? settlementParties.map((p) => p.name).join(', ')
          : null),
    path,
    'matching line identity, active description and settlement',
  );
  const tiers = data.prices
    .filter(isTierEntry)
    .sort((a, b) => a.quantityRange.min - b.quantityRange.min);
  assertEdgeContract(
    equalJson(tiers, quantityTiers),
    path,
    'the complete ordered raw tiers',
  );
  const first = tiers[0];
  const variant = selectedVariant ?? first;
  const price = variant?.price;
  assertEdgeContract(
    (selectedVariant
      ? data.prices.some((entry) => equalJson(entry, selectedVariant))
      : !!first || !data.prices.length) &&
      values.chargeMode ===
        (first ? 'tiers' : selectedVariant ? 'selected' : 'unpriced') &&
      values.amountBasis === (first ? 'quantity_total' : 'unit') &&
      values.priceVariantId === (selectedVariant?.id ?? null) &&
      values.priceType === (price?.type ?? null) &&
      (!selectedVariant ||
        price?.type !== 'fixed' ||
        values.catalogAmount === price.amount) &&
      values.priceUnit === (price && 'unit' in price ? price.unit : null) &&
      (variant?.billingPeriod == null ||
        variant.billingPeriod === values.billingPeriod),
    path,
    'a selected source variant, quantity tiers or an unpriced item',
  );
  const option =
    source.kind === 'product'
      ? source.quantityOptions.find(
          (o) => o.priceVariantId === values.priceVariantId,
        )
      : null;
  const policy = data.addonPolicy;
  const included = policy?.includedQuantity;
  assertEdgeContract(
    values.availability === (policy?.availability ?? 'paid') &&
      values.quantitySource ===
        (policy?.quantitySource ?? option?.quantitySource) &&
      (!first || values.quantitySource === first.quantityRange.source) &&
      (!option?.integerOnly || Number.isInteger(values.quantity)) &&
      (!included ||
        (values.priceVariantId === included.priceVariantId &&
          values.billingPeriod === included.billingPeriod)) &&
      values.includedMaxUnits === (included?.maxUnits ?? null) &&
      values.includedMultiplier === (included?.multiplier ?? null),
    path,
    'quantity and availability consistent with the source',
  );
  assertEffectiveParameters(line, path);
}

function assertEffectiveParameters(
  {
    sourceDefinition,
    selectedVariant,
    effectiveParameters: effective,
    values,
  }: ResolvedAgreementLine,
  path: string,
) {
  const base = sourceDefinition.resolvedParameters;
  const params = selectedVariant?.parameters;
  const { duration, participants, facilitators, meetings } = effective;
  const frequency = meetings?.frequency;
  const cooperation = meetings?.cooperationLength;
  assertEdgeContract(
    duration === (params?.durationMinutes ?? base.duration) &&
      equalJson(participants, base.participants) &&
      equalJson(facilitators, base.facilitators) &&
      (meetings?.meetingCount ?? null) ===
        (params?.meetingCount ?? base.meetings?.meetingCount ?? null) &&
      equalJson(
        frequency ?? null,
        params?.frequency ?? base.meetings?.frequency ?? null,
      ) &&
      equalJson(cooperation ?? null, base.meetings?.cooperationLength ?? null),
    path,
    'effective parameters matching variant overrides',
  );
  assertEdgeContract(
    values.durationMinutes === duration &&
      values.meetingCount === (meetings?.meetingCount ?? null) &&
      values.frequencyCount === (frequency?.count ?? null) &&
      values.frequencyInterval === (frequency?.interval ?? null) &&
      values.frequencyUnit === (frequency?.unit ?? null) &&
      values.cooperationCount === (cooperation?.count ?? null) &&
      values.cooperationMode === (cooperation?.mode ?? null) &&
      values.cooperationUnit === (cooperation?.unit ?? null) &&
      values.participantsMin === (participants?.min ?? null) &&
      values.participantsMax === (participants?.max ?? null) &&
      values.facilitatorsMin === (facilitators?.min ?? null) &&
      values.facilitatorsMax === (facilitators?.max ?? null),
    path,
    'line values matching effective service parameters',
  );
}
