import type { CommercialActionAppearance } from '../commercial-page';
import type {
  CommercialBlockType,
  CommercialProductKind,
  CommercialButtonLayout,
  CommercialCardOrientation,
  CommercialProductCollectionBlock,
  CommercialSectionSurface,
  CommercialTextAlign,
} from '../commercial-page-builder';

export type AdminCommercialPagesListPageTranslations = {
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptyDescription: string;
  loadErrorTitle: string;
};

export type AdminCommercialPagesListTableTranslations = {
  page: string;
  draftUpdatedAt: string;
  effectiveFrom: string;
};

export type AdminCommercialPagesListToastTranslations = {
  loadFailedDetail: string;
};

export type AdminCommercialPagesNavigationTranslations = {
  backToPages: string;
};

export type AdminCommercialPagesEditorPageTranslations = {
  title: string;
  subtitle: string;
  loadErrorTitle: string;
};

export type AdminCommercialPagesEditorStepsTranslations = {
  contentSeo: string;
  layout: string;
  previewSave: string;
};

export type AdminCommercialPagesDiagnosticsTranslations = {
  issues: string;
};

export type AdminCommercialPagesMetadataTranslations = {
  sectionTitle: string;
  draftSlug: string;
  slugPattern: string;
  heading: string;
  menuLabel: string;
};

export type AdminCommercialPagesSeoTranslations = {
  ogTitle: string;
  ogDescription: string;
};

export type AdminCommercialPagesEditorToastTranslations = {
  loadFailedDetail: string;
  saveSuccessSummary: string;
  saveSuccessDetail: string;
  saveFailedSummary: string;
  saveFailedDetail: string;
};

export type AdminCommercialPagesPreviewPageTranslations = {
  unsaved: string;
  draft: string;
  published: string;
  revision: string;
  seoTitle: string;
  badge: string;
  persistedBadge: string;
  persistedReady: string;
  loadErrorTitle: string;
  loadErrorDescription: string;
  backToEditor: string;
};

export type AdminCommercialPagesPublicationTranslations = {
  confirm: string;
  afterPublish: string;
  dialogTitle: string;
  description: string;
  validate: string;
  validationReady: string;
  validationIssues: string;
  issuePath: string;
};

export type AdminCommercialPagesPublicationToastTranslations = {
  validationReadySummary: string;
  validationReadyDetail: string;
  validationBlockedSummary: string;
  validationBlockedDetail: string;
  validationFailedSummary: string;
  validationFailedDetail: string;
  publishSuccessSummary: string;
  publishSuccessDetail: string;
  publishFailedSummary: string;
  publishFailedDetail: string;
};

export type AdminCommercialPagesProductsTranslations = {
  sectionTitle: string;
  empty: string;
  product: string;
  saveProduct: string;
  addons: string;
};

export type AdminCommercialPagesReferenceTranslations = {
  context: string;
  categoryContext: string;
  allPrices: string;
  noDescription: string;
  catalogCard: string;
  linkedDescription: string;
  linkedInUse: string;
  missing: string;
  unavailableDescription: string;
  unavailableCategory: string;
  invalid: string;
  refresh: string;
  refreshCatalog: string;
  allProducts: string;
  unchanged: string;
  afterSave: string;
  reload: string;
  discard: string;
  contract: string;
};

export type AdminCommercialPagesSectionsTranslations = {
  sectionTitle: string;
  empty: string;
};

export type AdminCommercialPagesSectionTranslations = {
  lead: string;
  surface: string;
  textAlign: string;
  blocks: string;
  emptyBlocks: string;
  addBlock: string;
};

export type AdminCommercialPagesButtonsTranslations = {
  layout: string;
  align: string;
  empty: string;
  add: string;
  route: string;
  appearance: string;
  iconKey: string;
  noIcon: string;
};

export type AdminCommercialPagesCardsTranslations = {
  cardOrientation: string;
  columnCount: string;
  empty: string;
  add: string;
  title: string;
  body: string;
};

export type AdminCommercialPagesProductCollectionTranslations = {
  products: string;
  presentation: string;
  fields: string;
  fieldsHint: string;
  emptyFields: string;
  addField: string;
  fieldKey: string;
  fieldLabel: string;
  visibleProducts: string;
  labelOverrides: string;
  addLabelOverride: string;
  overrideLabel: string;
  duplicateLabelOverride: string;
  staleProductReference: string;
  selectedCount: string;
  customizeField: string;
  hideCustomization: string;
  incompleteField: string;
  comparison: string;
  comparisonHint: string;
  emptyComparisonSections: string;
  addComparisonSection: string;
  comparisonSectionHeading: string;
  comparisonRows: string;
  emptyComparisonRows: string;
  comparisonRowLabel: string;
  comparisonRowFields: string;
  incompleteComparison: string;
};

export type AdminCommercialPagesTableTranslations = {
  columns: string;
  addColumn: string;
  columnHeading: string;
  rows: string;
  addRow: string;
  cell: string;
};

export type AdminCommercialPagesFaqTranslations = {
  empty: string;
  add: string;
  question: string;
  answer: string;
};

export type AdminCommercialPagesEditorActionsTranslations = {
  moveSectionUp: string;
  moveSectionDown: string;
  removeSection: string;
};

export type AdminCommercialPagesValidationTranslations = {
  invalidRoute: string;
};

export type AdminCommercialPagesDraftStatusTranslations = {
  dirty: string;
  clean: string;
};

export type AdminCommercialPagesBlockTypeTranslations = Record<
  Exclude<CommercialBlockType, 'cards' | 'table' | 'faq'>,
  string
>;
export type AdminCommercialPagesSectionSurfaceTranslations = Record<CommercialSectionSurface, string>;
export type AdminCommercialPagesTextAlignTranslations = Record<CommercialTextAlign, string>;
export type AdminCommercialPagesButtonLayoutTranslations = Record<CommercialButtonLayout, string>;
export type AdminCommercialPagesCardOrientationTranslations = Record<CommercialCardOrientation, string>;
export type AdminCommercialPagesCollectionPresentationTranslations = Record<
  Exclude<CommercialProductCollectionBlock['presentation']['type'], 'cards' | 'table'>,
  string
>;
export type AdminCommercialPagesProductKindTranslations = Record<CommercialProductKind, string>;
export type AdminCommercialPagesActionAppearanceTranslations = Record<CommercialActionAppearance, string>;
