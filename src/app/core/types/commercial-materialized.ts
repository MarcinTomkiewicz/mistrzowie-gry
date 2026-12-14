import type { CatalogResolvedParameters } from './catalog-service-parameters';
import type {
  CatalogAddon, CatalogDescription, CatalogItem, CatalogLogisticsPolicy, CatalogPolicy,
  CatalogResolvedPriceEntry, CatalogSettlementPartyReference,
} from './commercial-catalog';
import type { CommercialPageEditorSeo, CommercialTaxDisplayMode } from './commercial-page';
import type {
  CommercialBuilderSection, CommercialCard, CommercialCardsBlock, CommercialMaterializedConstants,
  CommercialPageBlock, CommercialProductCollectionBlock, CommercialProductField,
} from './commercial-page-builder';
import type { CommercialProductFieldKey } from './commercial-product';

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

export type MaterializedReference = {
  id: string;
  catalogId: string;
  position: number;
  contextProductId: string | null;
  priceVariantId: string | null;
  descriptionId: string | null;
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

export type MaterializedFieldKey = Exclude<CommercialProductFieldKey,
  'sessions' | 'participantsPerFacilitatorMax' | 'facilitatorCount' | 'tableCount'
> | 'meetings' | 'facilitators';

type MaterializedField = Omit<CommercialProductField, 'key'> & {
  key: MaterializedFieldKey;
  descriptionRefs: { productId: string; descriptionId: string | null }[];
};

type MaterializedBlock =
  | Exclude<CommercialPageBlock, CommercialCardsBlock | CommercialProductCollectionBlock>
  | (Omit<CommercialCardsBlock, 'items'> & { items: (Omit<CommercialCard, 'price'> | MaterializedReference)[] })
  | (Omit<CommercialProductCollectionBlock, 'fields'> & { fields: MaterializedField[] });

export type MaterializedPageSection = Omit<CommercialBuilderSection, 'blocks'> & { blocks: MaterializedBlock[] };

export type MaterializedPageContent = {
  seo: { [K in keyof CommercialPageEditorSeo]: string | null };
  lead: string | null;
  slug: string;
  heading: string | null;
  menuLabel: string | null;
  sections: MaterializedPageSection[];
  categoryId: string | null;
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
