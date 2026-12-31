import type { CatalogServiceFacts } from './catalog-agreement.ts';
import type {
  CatalogCategory,
  CatalogIncludedQuantity,
  CatalogPolicy,
} from './commercial-catalog.ts';
import type { ContractCatalogContext } from './contract-catalog-context.ts';
import type {
  ResolvedAgreementLine,
  SelectedVariant,
} from './contract-catalog-line.ts';
import type { ContractValues } from './contract-template-configuration.ts';

export type IncludedEntitlement = {
  addonId: string;
  name: string;
  policy: CatalogPolicy & {
    availability: 'included';
    includedQuantity: CatalogIncludedQuantity;
  };
  categoryRuleId: string | null;
  productRuleId: string | null;
  quantity: number;
  referenceTotal: number | null;
  payableTotal: 0;
  includedWorkMinutes: number | null;
  priceVariant: SelectedVariant | null;
  unitDurationMinutes: number | null;
};

export type ContractCatalogSnapshot = Pick<
  ContractCatalogContext,
  | 'templateId'
  | 'templateRevision'
  | 'templateSha256'
  | 'familyId'
  | 'productId'
  | 'catalogFingerprint'
  | 'constantsFingerprint'
  | 'dependencyFingerprint'
  | 'constants'
> & {
  familyRevision: number;
  categoryId: string;
  categoryName: string;
  taxDisplayMode: CatalogCategory['data']['taxDisplayMode'];
  catalogRevision: number;
  serviceFacts: CatalogServiceFacts;
  logisticsPolicyId: string | null;
  includedEntitlements: IncludedEntitlement[];
  lines: ResolvedAgreementLine[];
  prefill: ContractValues;
};

export type ContractCatalogTerms = {
  snapshot: ContractCatalogSnapshot;
  fingerprint: string;
};
