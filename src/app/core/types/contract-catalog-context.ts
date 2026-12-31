import type {
  CatalogCategory,
  CatalogLogisticsPolicy,
  CatalogResolvedAddon,
  CatalogResolvedLogistics,
  CatalogResolvedProduct,
} from './commercial-catalog.ts';
import type { CommercialConstantAdminItem } from './commercial-constant-admin.ts';
import type { ContractFamilyContext } from './contract-family-context.ts';
import type { ContractTemplateStatus } from './contract-template.ts';

export type ContractCatalogContextRequest = {
  template_id: string;
  product_id: string | null;
};

export type ContractCatalogConstant = {
  [K in CommercialConstantAdminItem['valueType']]: {
    token: string;
    valueType: K;
    value: Extract<
      CommercialConstantAdminItem,
      { valueType: K }
    >['publishedValue'];
  };
}[CommercialConstantAdminItem['valueType']];

type ContractCatalogAddon = CatalogResolvedAddon & {
  data: {
    classification: Exclude<
      CatalogResolvedAddon['data']['classification'],
      'logistics'
    >;
    addonPolicy: { availability: 'paid' | 'included' | 'client_provided' };
  };
};

type ContractClientLogistics = CatalogResolvedLogistics & {
  logisticsPurpose: 'client_charge';
  categoryRuleId: null;
  productRuleId: null;
  data: {
    classification: 'logistics';
    addonPolicy: { availability: 'paid' | 'client_provided' };
  };
};

type ContractClientLogisticsPolicy = CatalogLogisticsPolicy & {
  data: { purpose: 'client_charge'; archived: false };
};

export type ContractCatalogContext = {
  templateId: string;
  templateStatus: Exclude<ContractTemplateStatus, 'retired'>;
  templateRevision: number;
  templateSha256: string;
  configurationFingerprint: string;
  familyId: string;
  familyContext: ContractFamilyContext;
  productId: string | null;
  catalogRevision: number | null;
  catalogFingerprint: string;
  constantsFingerprint: string;
  dependencyFingerprint: string;
  linked: boolean;
  ready: boolean;
  selectionRequired: boolean;
  category: CatalogCategory | null;
  product: CatalogResolvedProduct | null;
  products: CatalogResolvedProduct[];
  addons: ContractCatalogAddon[];
  logistics: ContractClientLogistics[];
  logisticsPolicies: ContractClientLogisticsPolicy[];
  constants: ContractCatalogConstant[];
};
