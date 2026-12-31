import type {
  CatalogPromotion,
  CatalogServiceFacts,
} from './catalog-agreement';
import type {
  CatalogPriceEntry,
  CatalogQuantityOption,
} from './commercial-catalog';
import type { ContractCatalogContext } from './contract-catalog-context';
import type {
  AgreementLineRequest,
  ContractCatalogTermsRequest,
} from './contract-catalog-request';
import type { ContractCatalogTerms } from './contract-catalog-terms';
import type { ContractPreparationLoadState } from './contract-preparation-state';

export type LinkedPreparation = Extract<
  ContractPreparationLoadState,
  { status: 'linked' }
>;

export type ContractPriceOption = Pick<
  CatalogQuantityOption,
  'priceVariantId' | 'quantitySource'
> & {
  integerOnly?: boolean;
  item:
    | NonNullable<ContractCatalogContext['product']>
    | ContractCatalogContext['addons'][number];
  key: string;
  tiers: CatalogPriceEntry[];
  parameters?: CatalogPriceEntry['parameters'];
  period: CatalogPriceEntry['billingPeriod'];
  price: CatalogPriceEntry['price'];
};

export type ContractLineDraft = Pick<
  AgreementLineRequest,
  | 'groupId'
  | 'rowId'
  | 'descriptionId'
  | 'agreedAmount'
  | 'percentage'
  | 'basisAmount'
> & {
  choice: string | null;
  quantity: number | null;
  billingPeriod: AgreementLineRequest['billingPeriod'] | null;
  reason: string;
  promotionKind: CatalogPromotion['kind'] | null;
  promotionValue: number | null;
  promotionScope: CatalogPromotion['scope'] | null;
  months: number | null;
  startMonth: string;
};

export type ContractTermsDraft = Omit<CatalogServiceFacts, 'groupSizes'> & {
  groupSizes: string;
  lines: ContractLineDraft[];
  includedPlacements: ContractCatalogTermsRequest['includedPlacements'];
};

export type ContractTermsResolution =
  | { status: 'idle' | 'loading' }
  | {
      status: 'failed';
      error:
        | 'sessionExpired'
        | 'accessDenied'
        | 'conflict'
        | 'unavailable'
        | 'failed';
    }
  | {
      status: 'resolved' | 'confirmed';
      request: ContractCatalogTermsRequest;
      terms: ContractCatalogTerms;
    };
