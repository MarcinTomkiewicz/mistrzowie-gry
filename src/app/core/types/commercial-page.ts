import type { MaterializedPageContent } from './commercial-materialized';

export type CommercialPageKey =
  | 'individual-offer'
  | 'business-offer'
  | 'institution-offer'
  | 'event-offer'
  | 'standards-logistics';

export type CommercialPageKind = 'offer' | 'information';

export type PublicCommercialPageNavItem = {
  key: CommercialPageKey;
  heading: string;
  menuLabel: string | null;
  slug: string;
};

export type CommercialTaxDisplayMode =
  | 'gross'
  | 'net'
  | 'audience_dependent';

export type CommercialActionAppearance =
  | 'primary'
  | 'success'
  | 'secondary';

export type CommercialPageEditorSeo = {
  title: string;
  description: string;
  ogTitle: string | null;
  ogDescription: string | null;
};

export type CommercialPageIdentity = {
  id: string;
  key: CommercialPageKey;
  locale: string;
  kind: CommercialPageKind;
  navigationLabel: string;
  taxDisplayMode: CommercialTaxDisplayMode;
};

type PageBody = Pick<MaterializedPageContent, 'constants' | 'products' | 'sections'>;

type CommercialPage = CommercialPageIdentity & Omit<MaterializedPageContent, keyof PageBody> & {
  requestedSlug: string;
  resolvedFromAlias: boolean;
  seo: MaterializedPageContent['seo'] & { canonicalUrl: string };
  effectiveFrom: string | null;
  publishedAt: string | null;
};

export type CommercialPageDocument = PageBody & { page: CommercialPage };

export type PublicCommercialPageDocument = CommercialPageDocument & {
  page: {
    heading: string;
    seo: CommercialPageEditorSeo;
    effectiveFrom: string;
    publishedAt: string;
  };
};
