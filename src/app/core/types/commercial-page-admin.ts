import type { MaterializedTaxMode } from './commercial-materialized';
import type { CommercialPageIdentity } from './commercial-page';
import type {
  CommercialPageBuilderDocument,
} from './commercial-page-builder';
import type { CommercialPageEditorDocument } from './commercial-page-editor';

type CommercialPageAdminPage = CommercialPageIdentity & {
  slug: string;
  publishedSlug: string;
};

export type CommercialPageAdminListItem = Pick<CommercialPageIdentity, 'id' | 'locale' | 'kind' | 'navigationLabel'> & {
  documentId: string;
  key: string;
  slug: string;
  publishedSlug: string | null;
  categoryId: string | null;
  taxDisplayMode: MaterializedTaxMode | null;
  heading: string | null;
  hasDraftChanges: boolean;
  draftRevision: number;
  previewedRevision: number | null;
  previewedDependencyFingerprint: string | null;
  previewedAt: string | null;
  previewedBy: string | null;
  draftUpdatedAt: string;
  draftUpdatedBy: string | null;
  publishedAt: string | null;
  effectiveFrom: string | null;
  publishedBy: string | null;
};

export type CommercialPageAdminDetail = {
  page: CommercialPageAdminPage;
  draft: CommercialPageEditorDocument;
  draftRevision: number;
  previewedRevision: number | null;
  hasDraftChanges: boolean;
  draftUpdatedAt: string;
  draftUpdatedBy: string | null;
  publishedAt: string | null;
  publishedBy: string | null;
  effectiveFrom: string | null;
};

export type CommercialPageAdminSavePayload = {
  p_page_id: string;
  p_locale: string;
  p_document: CommercialPageEditorDocument;
};

export type CommercialPageAdminUnsavedPreviewPayload = {
  p_page_id: string;
  p_locale: string;
  p_document: CommercialPageEditorDocument;
};

export type CommercialPagePublicationIssueCode =
  | 'required'
  | 'invalid_slug'
  | 'duplicate_section_position'
  | 'duplicate_block_position'
  | 'duplicate_product_position'
  | 'duplicate_item_position'
  | 'invalid_section_presentation'
  | 'invalid_block_type'
  | 'invalid_rich_content'
  | 'invalid_action'
  | 'invalid_action_route'
  | 'invalid_icon'
  | 'invalid_price'
  | 'invalid_price_range'
  | 'invalid_percentage'
  | 'invalid_settlement'
  | 'invalid_duration'
  | 'invalid_participants'
  | 'invalid_frequency'
  | 'invalid_cooperation_length'
  | 'invalid_product_reference'
  | 'invalid_product_collection'
  | 'invalid_table'
  | 'unknown_token'
  | 'constant_unpublished'
  | 'placeholder_present'
  | 'preview_required';

export type CommercialPagePublicationIssue = {
  code: CommercialPagePublicationIssueCode;
  path: string;
  messageKey: string;
};

export type CommercialPagePublishResult =
  | {
      published: true;
      issues: [];
      document: CommercialPageBuilderDocument;
    }
  | {
      published: false;
      issues: CommercialPagePublicationIssue[];
      document: null;
    };
