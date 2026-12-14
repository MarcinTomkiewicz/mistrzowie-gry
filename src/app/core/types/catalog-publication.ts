import type { CatalogDocument, CatalogState } from './commercial-catalog';
import type { MaterializedPageContent, MaterializedSharedContent } from './commercial-materialized';
import type { CommercialPageAdminListItem, CommercialPagePublicationIssue } from './commercial-page-admin';

export type CatalogPublicationPage = Pick<CommercialPageAdminListItem, 'documentId' | 'draftRevision'> & {
  effectiveFrom: string;
};

export type CatalogImpactIssue = CommercialPagePublicationIssue & { reason?: string; token?: string };

type ImpactContent<T> = { before: T | null; after: T | null };

export type CatalogImpactDocument = {
  documentId: string;
  sourceKey: string;
  affected: boolean;
  issues: CatalogImpactIssue[];
  beforeFingerprint: string | null;
  afterFingerprint: string | null;
} & (
  | ({ sourceKind: 'page'; selected: boolean } & ImpactContent<MaterializedPageContent>)
  | ({ sourceKind: 'shared'; selected: false } & ImpactContent<MaterializedSharedContent>)
);

export type CatalogPublicationPlan = {
  revision: number;
  draft: CatalogDocument;
  selection: CatalogPublicationPage[];
  documents: CatalogImpactDocument[];
  blockedDocumentIds: string[];
} & ({ canPublish: true; fingerprint: string } | { canPublish: false; fingerprint: null });

export type CatalogPublicationResult = {
  published: true;
  revision: number;
  selection: CatalogPublicationPage[];
  affectedDocumentIds: string[];
  catalog: CatalogState;
};

export type CatalogPublicationDiagnostic =
  | { blockedDocumentIds: string[] }
  | { documentId?: string; issues: CatalogImpactIssue[] };

export type CatalogPublicationError = {
  kind: 'conflict' | 'forbidden' | 'missing' | 'invalid' | 'incomplete' | 'publishedInvalid' | 'duplicate' | 'contract' | 'failed';
  detail?: string;
  diagnostic?: CatalogPublicationDiagnostic;
};
