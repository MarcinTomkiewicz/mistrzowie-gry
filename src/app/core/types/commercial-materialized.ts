import type { CatalogResolvedParameters } from './catalog-service-parameters';
import type {
  CatalogAddon, CatalogDescription, CatalogItem, CatalogLogisticsPolicy, CatalogPolicy,
  CatalogResolvedPriceEntry, CatalogSettlementPartyReference,
} from './commercial-catalog';
import type { CommercialTaxDisplayMode } from './commercial-page';
import type {
  CommercialCatalogReference, CommercialLayoutField, CommercialLayoutSection, CommercialMaterializedConstants,
  CommercialPageDocumentFields,
} from './commercial-page-builder';

export type MaterializedTaxMode = Exclude<CommercialTaxDisplayMode, 'none'>;
export type MaterializedPrice = CatalogResolvedPriceEntry | (Omit<CatalogResolvedPriceEntry, 'price'> & {
  chargeMode: 'selected'; status: 'planned'; primary: false; price: null; quantityRange: null;
});

type MaterializedItemData = Pick<CatalogItem['data'],
  'name' | 'position' | 'archived' | 'classification' | 'settlementPartyIds' | 'addonPolicy'
> & CatalogResolvedParameters & {
  descriptions: Omit<CatalogDescription, 'definitionId'>[];
  prices: MaterializedPrice[];
  settlement: string | null;
};

type IncludedAddon = {
  id: string;
  name: string;
  classification: Exclude<CatalogAddon['data']['classification'], 'logistics'>;
  policy: CatalogPolicy;
  priceVariant: CatalogResolvedPriceEntry | null;
  unitDurationMinutes: number | null;
};

type MealPresentationPolicy = Pick<CatalogLogisticsPolicy, 'id'> &
  Pick<CatalogLogisticsPolicy['data'], 'name' | 'mealBands' | 'mealDeductions'>;

export type MaterializedReference = CommercialCatalogReference & {
  categoryId: string | null;
  taxDisplayMode: MaterializedTaxMode;
  kind: CatalogItem['kind'];
  data: MaterializedItemData;
  settlementParties: CatalogSettlementPartyReference[];
  presentationName: string;
  includedAddons: IncludedAddon[];
  categoryRuleId: string | null;
  productRuleId: string | null;
  mealPolicies?: MealPresentationPolicy[];
};

export type MaterializedFieldKey = CommercialLayoutField['key'];
export type MaterializedPageSection = CommercialLayoutSection<MaterializedReference>;

export type MaterializedPageContent = CommercialPageDocumentFields & {
  sections: MaterializedPageSection[];
  products: MaterializedReference[];
  constants: CommercialMaterializedConstants;
  taxDisplayMode: MaterializedTaxMode;
};

export type SharedItemValue = null | boolean | number | string | SharedItemValue[] | { [key: string]: SharedItemValue };
type SharedPlainItem = {
  id: string;
  position: number;
  title: string;
  body: string | null;
  capacity: SharedItemValue;
  schedule: SharedItemValue;
};

export type MaterializedSharedContent = {
  heading: string;
  lead: string | null;
  items: (SharedPlainItem | MaterializedReference)[];
  categoryId: null;
  constants: CommercialMaterializedConstants;
  taxDisplayMode: 'audience_dependent';
  standardSessionDurationMinutes?: number;
};

export type MaterializedContent = MaterializedPageContent | MaterializedSharedContent;
