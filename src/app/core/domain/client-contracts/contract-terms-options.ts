import {
  CATALOG_LOGISTICS_SOURCES,
  type CatalogDescription,
} from '../../types/commercial-catalog';
import type { ContractCatalogContext } from '../../types/contract-catalog-context';
import type {
  ContractPriceOption,
  LinkedPreparation,
} from '../../types/contract-terms-form';
import { isCatalogTier } from '../commercial-catalog/catalog-prices';

function priceOptions(
  item: ContractPriceOption['item'],
): ContractPriceOption[] {
  const active = item.data.prices.filter((entry) => entry.status === 'active');
  const tiers = active
    .filter((entry) => isCatalogTier(entry.chargeMode))
    .sort((a, b) => (a.quantityRange?.min ?? 0) - (b.quantityRange?.min ?? 0));
  const variants = active.filter((entry) => entry.chargeMode === 'selected');
  const options: ContractPriceOption[] = [];
  for (const variant of tiers.length ? [null] : variants) {
    const priceVariantId = variant?.id ?? null;
    const quantity =
      item.kind === 'product'
        ? item.quantityOptions.find(
            (option) => option.priceVariantId === priceVariantId,
          )
        : {
            priceVariantId,
            quantitySource: item.data.addonPolicy.quantitySource,
          };
    if (
      !quantity ||
      tiers.some((t) => t.quantityRange?.source !== quantity.quantitySource)
    )
      continue;
    options.push({
      ...quantity,
      item,
      key: item.id + '/' + (priceVariantId ?? 'tiers'),
      tiers,
      parameters: variant?.parameters,
      period: variant ? variant.billingPeriod : tiers[0].billingPeriod,
      price: variant?.price ?? null,
    });
  }
  return options;
}

export function includedAddons(context: ContractCatalogContext) {
  return context.addons.filter(
    (item) => item.data.addonPolicy.availability === 'included',
  );
}

export function contractTermsOptions({ context, groups }: LinkedPreparation) {
  const paid = context.addons.filter(
    (item) => item.data.addonPolicy.availability === 'paid',
  );
  return {
    base: context.product ? priceOptions(context.product) : [],
    addons: groups.length ? paid.flatMap(priceOptions) : [],
    noGroup: !groups.length && paid.length > 0,
    included: includedAddons(context),
    logistics: context.logistics.flatMap(logisticsOptions),
    policies: context.logisticsPolicies.filter(
      ({ data }) => !data.archived && data.purpose === 'client_charge',
    ),
  };
}

function logisticsOptions(
  item: ContractCatalogContext['logistics'][number],
): ContractPriceOption[] {
  const { availability, quantitySource } = item.data.addonPolicy;
  if (
    item.logisticsPurpose !== 'client_charge' ||
    item.data.archived ||
    quantitySource === 'person_days' ||
    !CATALOG_LOGISTICS_SOURCES.some((source) => source === quantitySource)
  )
    return [];
  if (availability === 'paid') return priceOptions(item);
  return [
    {
      item,
      key: item.id,
      priceVariantId: null,
      quantitySource,
      tiers: [],
      period: null,
      price: null,
    },
  ];
}

export function validDescription(
  descriptions: CatalogDescription[],
  id: string | null,
) {
  return id === null || descriptions.some((d) => !d.archived && d.id === id);
}

export function mealDescriptions(
  context: ContractCatalogContext,
  policyId: string | null,
  minutes: number | null,
) {
  if (minutes === null) return [];
  const policy = context.logisticsPolicies.find(({ id }) => id === policyId);
  // Only identify the description owner in the published ranges. The resolver supplies the allowance.
  const band = policy?.data.mealBands.find(
    ({ minMinutes, maxMinutes }) =>
      minMinutes <= minutes && (maxMinutes === null || minutes <= maxMinutes),
  );
  return (
    context.logistics.find((item) => item.id === band?.itemId)?.data
      .descriptions ?? []
  );
}
