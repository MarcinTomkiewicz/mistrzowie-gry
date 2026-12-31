import type {
  CatalogPromotion,
  CatalogServiceFacts,
} from './catalog-agreement.ts';
import type { CatalogMealFacts } from './commercial-catalog.ts';
import type {
  AgreementLineValues,
  ResolvedAgreementLine,
} from './contract-catalog-line.ts';

type Placement = Pick<
  ResolvedAgreementLine,
  'groupId' | 'rowId' | 'descriptionId'
>;

export type IncludedPlacement = Placement & { itemId: string };

export type AgreementLineRequest = IncludedPlacement &
  Pick<
    AgreementLineValues,
    'priceVariantId' | 'quantitySource' | 'quantity' | 'billingPeriod'
  > & {
    agreedAmount: number | null;
    reason: string | null;
    percentage: number | null;
    basisAmount: number | null;
    promotion: CatalogPromotion | null;
  };

export type MealDay = Placement &
  CatalogMealFacts & {
    personKey: string;
    serviceDate: string;
  };

export type ContractCatalogTermsRequest = {
  productId: string | null;
  dependencyFingerprint: string;
  lines: AgreementLineRequest[];
  serviceFacts: CatalogServiceFacts;
  includedPlacements: IncludedPlacement[];
  logisticsLines: AgreementLineRequest[];
  logisticsPolicyId: string | null;
  mealDays: MealDay[];
};
