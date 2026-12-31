import type { ContractCatalogContext } from '../../types/contract-catalog-context';
import type {
  AgreementLineRequest,
  ContractCatalogTermsRequest,
} from '../../types/contract-catalog-request';
import type {
  ContractLineDraft,
  ContractPriceOption,
  ContractTermsDraft,
  LinkedPreparation,
} from '../../types/contract-terms-form';
import { isCatalogTier } from '../commercial-catalog/catalog-prices';
import { isContractCatalogTermsRequest } from './contract-catalog-request';
import { contractGroupCapacity } from './contract-terms-groups';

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

function includedAddons(context: ContractCatalogContext) {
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
  };
}

export function emptyContractLine({
  groupId,
  rowId,
}: Pick<ContractLineDraft, 'groupId' | 'rowId'>): ContractLineDraft {
  return {
    groupId,
    rowId,
    choice: null,
    descriptionId: null,
    quantity: null,
    billingPeriod: null,
    agreedAmount: null,
    reason: '',
    percentage: null,
    basisAmount: null,
    promotionKind: null,
    promotionValue: null,
    promotionScope: null,
    months: null,
    startMonth: '',
  };
}

export function contractTermsDraft(
  { context, groups }: LinkedPreparation,
  nextRowId: () => string | null,
): ContractTermsDraft {
  return {
    participants: null,
    facilitators: null,
    groupSizes: '',
    includedPlacements: includedAddons(context).map(({ id, data }) => ({
      itemId: id,
      groupId:
        data.addonPolicy.defaultSelected && groups.length === 1
          ? groups[0].id
          : null,
      rowId: groups.length ? nextRowId() : null,
      descriptionId: null,
    })),
    lines: context.product
      ? [emptyContractLine({ groupId: null, rowId: null })]
      : [],
  };
}

export function requiresAgreement({ price }: ContractPriceOption): boolean {
  return (
    price?.type === 'from' ||
    price?.type === 'range' ||
    price?.type === 'custom_quote'
  );
}

function validDescription(
  item: ContractPriceOption['item'],
  id: string | null,
) {
  return (
    id === null ||
    item.data.descriptions.some((d) => !d.archived && d.id === id)
  );
}

function lineRequest(
  row: ContractLineDraft,
  option: ContractPriceOption,
): AgreementLineRequest | null {
  const { price, item, priceVariantId, quantitySource, integerOnly } = option;
  const {
    groupId,
    rowId,
    descriptionId,
    agreedAmount,
    percentage,
    basisAmount,
    reason,
  } = row;
  const billingPeriod = option.period ?? row.billingPeriod;
  const quantity = quantitySource === 'one' ? 1 : row.quantity;
  if (
    quantity === null ||
    (integerOnly && !Number.isInteger(quantity)) ||
    !billingPeriod ||
    (requiresAgreement(option) && agreedAmount === null) ||
    !validDescription(item, descriptionId)
  )
    return null;

  if (price?.type === 'percentage') {
    if (
      basisAmount === null ||
      (price.value === null &&
        (percentage === null ||
          (price.minValue !== null && percentage < price.minValue) ||
          (price.maxValue !== null && percentage > price.maxValue)))
    )
      return null;
  }
  const {
    promotionKind: kind,
    promotionScope: scope,
    promotionValue: value,
  } = row;
  let promotion = null;
  if (kind) {
    if (
      scope === null ||
      value === null ||
      (price?.type === 'actual_cost' && agreedAmount === null)
    )
      return null;
    promotion = {
      kind,
      scope,
      value,
      months: scope === 'months' ? row.months : null,
      startMonth: scope === 'months' ? row.startMonth : null,
    };
  }
  return {
    itemId: item.id,
    groupId,
    rowId,
    descriptionId,
    priceVariantId,
    quantitySource,
    quantity,
    billingPeriod,
    agreedAmount,
    reason: reason || null,
    percentage:
      price?.type === 'percentage' ? (price.value ?? percentage) : null,
    basisAmount: price?.type === 'percentage' ? basisAmount : null,
    promotion,
  };
}

export function contractTermsRequest(
  { context, groups }: LinkedPreparation,
  options: ReturnType<typeof contractTermsOptions>,
  draft: ContractTermsDraft,
): ContractCatalogTermsRequest | null {
  if (
    !context.linked ||
    !context.ready ||
    context.selectionRequired ||
    draft.includedPlacements.length !== options.included.length ||
    contractGroupCapacity(groups, draft).some((entry) => entry.invalid)
  )
    return null;
  const ids = new Set(groups.map((group) => group.id));
  const includedPlacements: ContractCatalogTermsRequest['includedPlacements'] =
    [];
  for (const [index, item] of options.included.entries()) {
    const { itemId, groupId, rowId, descriptionId } =
      draft.includedPlacements[index];
    if (
      itemId !== item.id ||
      (groupId === null ? ids.size > 0 : !ids.has(groupId)) ||
      !validDescription(item, descriptionId)
    )
      return null;
    includedPlacements.push({ itemId, groupId, rowId, descriptionId });
  }
  const lines: AgreementLineRequest[] = [];
  for (const row of draft.lines) {
    if (row.groupId !== null && !ids.has(row.groupId)) return null;
    const choices = row.groupId === null ? options.base : options.addons;
    const option = choices.find((o) => o.key === row.choice);
    const line = option && lineRequest(row, option);
    if (!line) return null;
    lines.push(line);
  }
  const { participants, facilitators, groupSizes } = draft;
  const sizes = groupSizes.trim();
  if (sizes && !/^\d+(?:\s*,\s*\d+)*$/u.test(sizes)) return null;
  const request: ContractCatalogTermsRequest = {
    productId: context.productId,
    dependencyFingerprint: context.dependencyFingerprint,
    lines,
    serviceFacts: {
      participants,
      facilitators,
      groupSizes: sizes ? sizes.split(',').map(Number) : null,
    },
    includedPlacements,
    logisticsLines: [],
    logisticsPolicyId: null,
    mealDays: [],
  };
  return isContractCatalogTermsRequest(request) ? request : null;
}
