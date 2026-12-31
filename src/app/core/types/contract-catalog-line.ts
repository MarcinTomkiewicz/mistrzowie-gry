import type { CatalogPromotion } from './catalog-agreement.ts';
import type {
  CatalogResolvedParameters,
  CatalogCooperationMode,
  CatalogCooperationUnit,
  CatalogFrequencyUnit,
} from './catalog-service-parameters.ts';
import type {
  CATALOG_PRICE_UNITS,
  CATALOG_TIER_MODES,
  CatalogDescription,
  CatalogIncludedQuantity,
  CatalogMealCalculation,
  CatalogPriceEntry,
  CatalogQuantityOption,
} from './commercial-catalog.ts';
import type { ContractCatalogContext } from './contract-catalog-context.ts';
import type { FixedPrice, PriceType } from './price.ts';

export type AgreementSource = ContractCatalogContext[
  'products' | 'addons' | 'logistics'][number];
export type SelectedVariant = CatalogPriceEntry & {
  status: 'active';
  chargeMode: 'selected';
  quantityRange: null;
};
export type TierEntry = CatalogPriceEntry & {
  status: 'active';
  chargeMode: (typeof CATALOG_TIER_MODES)[number];
  billingPeriod: NonNullable<CatalogPriceEntry['billingPeriod']>;
  quantityRange: NonNullable<CatalogPriceEntry['quantityRange']>;
  price: FixedPrice;
  parameters: Record<string, never>;
};
export type MealAllowance = CatalogMealCalculation & {
  policy: ContractCatalogContext['logisticsPolicies'][number];
  personKey: string;
  serviceDate: string;
};
export type AgreementLineValues = {
  itemName: string;
  descriptionText: string | null;
  settlement: string | null;
  priceVariantId: string | null;
  priceType: PriceType | null;
  priceUnit: (typeof CATALOG_PRICE_UNITS)[number] | null;
  billingPeriod: CatalogIncludedQuantity['billingPeriod'];
  chargeMode: 'selected' | 'tiers' | 'unpriced';
  amountBasis: 'unit' | 'quantity_total';
  quantitySource: CatalogQuantityOption['quantitySource'];
  quantity: number;
  availability: ContractCatalogContext['addons'][number]['data']['addonPolicy']['availability'];
  isIncluded: boolean;
  isClientProvided: boolean;
  includedMaxUnits: number | null;
  includedMultiplier: number | null;
  includedWorkMinutes: number | null;
  includedDiscountPercent: 0 | 100;
  catalogAmount: number | null;
  referenceAmount: number | null;
  referenceTotal: number | null;
  baseAmount: number | null;
  amountAfterPromotion: number | null;
  totalBeforePromotion: number | null;
  totalAfterPromotion: number | null;
  promotionKind: CatalogPromotion['kind'] | 'none';
  promotionScope: CatalogPromotion['scope'] | 'none';
  promotionValue: number;
  promotionMonths: number | null;
  discountMode: CatalogPromotion['kind'] | 'none';
  discountPercent: number | null;
  discountAmount: number | null;
  durationMinutes: number | null;
  meetingCount: number | null;
  frequencyCount: number | null;
  frequencyInterval: number | null;
  frequencyUnit: CatalogFrequencyUnit | null;
  cooperationCount: number | null;
  cooperationMode: CatalogCooperationMode | null;
  cooperationUnit: CatalogCooperationUnit | null;
  participantsMin: number | null;
  participantsMax: number | null;
  facilitatorsMin: number | null;
  facilitatorsMax: number | null;
};

export type MealLineValues = AgreementLineValues & {
  logisticsPolicyName: string;
  travelMinutes: number;
  mealDeductionPercent: number;
  mealDeductionAmount: number;
};

export type ResolvedAgreementLine = {
  itemId: string;
  kind: AgreementSource['kind'];
  groupId: string | null;
  rowId: string | null;
  sourceDefinition: AgreementSource;
  descriptionId: string | null;
  selectedDescription: CatalogDescription | null;
  effectiveParameters: CatalogResolvedParameters;
  selectedVariant: SelectedVariant | null;
  quantityTiers: TierEntry[];
  agreedAmount: number | null;
  agreementReason: string | null;
  percentage: number | null;
  percentageBasisAmount: number | null;
  promotion: CatalogPromotion | null;
} & (
  | { values: AgreementLineValues; mealAllowance?: never }
  | { values: MealLineValues; mealAllowance: MealAllowance }
);
