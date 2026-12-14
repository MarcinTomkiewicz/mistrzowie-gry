import type {
  CommercialActionAppearance,
  CommercialPageEditorSeo,
} from './commercial-page';
import type { CommercialIconKey } from './commercial-icon';
import type { MaterializedReference } from './commercial-materialized';
import type { COMMERCIAL_PRODUCT_FIELD_KEYS } from '../configs/commercial-pages.config';
import type { RichContent, RichContentInlineNode } from './rich-content';

export type { CommercialIconKey } from './commercial-icon';
export type CommercialProductKind = MaterializedReference['kind'];

export type CommercialSectionSurface = 'plain' | 'card';
export type CommercialTextAlign = 'left' | 'center' | 'right';
export type CommercialBlockType =
  | 'rich_text'
  | 'buttons'
  | 'cards'
  | 'product_collection'
  | 'table'
  | 'faq';

export type CommercialButtonLayout = 'horizontal' | 'vertical';
export type CommercialCardOrientation = 'vertical' | 'horizontal';
export type CommercialSectionPresentation = {
  surface: CommercialSectionSurface;
  textAlign: CommercialTextAlign;
};

export type CommercialPositionedItem = {
  id: string;
  position: number;
};

type CommercialBlockBase<TType extends CommercialBlockType> =
  CommercialPositionedItem & {
    type: TType;
  };

export type CommercialButton = CommercialPositionedItem & {
  label: string;
  route: string;
  appearance: CommercialActionAppearance;
  iconKey: CommercialIconKey | null;
};

export type CommercialCard = CommercialPositionedItem & {
  title: string;
  body: RichContent | null;
};

export type CommercialProductLabelOverride = {
  productId: string;
  label: string;
};

export type CommercialLayoutField = CommercialPositionedItem & {
  key: typeof COMMERCIAL_PRODUCT_FIELD_KEYS[number];
  descriptionRefs: CommercialDescriptionReference[];
  label: string | null;
  productIds: string[] | null;
  labelOverrides: CommercialProductLabelOverride[];
};

export type CommercialTableColumn = CommercialPositionedItem & {
  label: string;
};

export type CommercialTableCell = {
  columnId: string;
  content: RichContent;
};

export type CommercialTableRow = CommercialPositionedItem & {
  cells: CommercialTableCell[];
};

export type CommercialFaqEntry = CommercialPositionedItem & {
  question: RichContentInlineNode[];
  answer: RichContent;
};

export type CommercialRichTextBlock =
  CommercialBlockBase<'rich_text'> & {
    content: RichContent;
  };

export type CommercialButtonsBlock = CommercialBlockBase<'buttons'> & {
  presentation: {
    layout: CommercialButtonLayout;
    align: CommercialTextAlign;
  };
  buttons: CommercialButton[];
};

export type CommercialCardsBlock<R extends CommercialCatalogReference = MaterializedReference> = CommercialBlockBase<'cards'> & {
  presentation: {
    orientation: CommercialCardOrientation;
    columns: 1 | 2 | 3;
  };
  items: (CommercialCard | R)[];
};

type CommercialProductCollectionBlockBase =
  CommercialBlockBase<'product_collection'> & {
    productIds: string[];
    fields: CommercialLayoutField[];
  };

export type CommercialProductCollectionCardsBlock =
  CommercialProductCollectionBlockBase & {
    presentation: {
      type: 'cards';
      orientation: CommercialCardOrientation;
      columns: 1 | 2 | 3;
    };
  };

export type CommercialProductCollectionTableBlock =
  CommercialProductCollectionBlockBase & {
    presentation: { type: 'table' };
  };

export type CommercialComparisonSection = CommercialPositionedItem & {
  heading: string | null;
  rows: CommercialComparisonRow[];
};

export type CommercialComparisonRow = CommercialPositionedItem & {
  label: string;
  fieldIds: string[];
};

export type CommercialProductCollectionComparisonTableBlock =
  CommercialProductCollectionBlockBase & {
    presentation: {
      type: 'comparison_table';
      sections: CommercialComparisonSection[];
    };
  };

export type CommercialProductCollectionBlock =
  | CommercialProductCollectionCardsBlock
  | CommercialProductCollectionTableBlock
  | CommercialProductCollectionComparisonTableBlock;

export type CommercialTableBlock = CommercialBlockBase<'table'> & {
  columns: CommercialTableColumn[];
  rows: CommercialTableRow[];
};

export type CommercialFaqBlock = CommercialBlockBase<'faq'> & {
  items: CommercialFaqEntry[];
};

export type CommercialLayoutSection<TReference extends CommercialCatalogReference, TContent = RichContent> =
  CommercialPositionedItem & {
    heading: string | null;
    lead: string | null;
    presentation: CommercialSectionPresentation;
    blocks: CommercialLayoutBlock<TReference, TContent>[];
  };

export type CommercialPageDocumentFields = {
  slug: string;
  heading: string | null;
  menuLabel: string | null;
  lead: string | null;
  seo: { [K in keyof CommercialPageEditorSeo]: string | null };
  categoryId: string | null;
};

export type CommercialCatalogReference = CommercialPositionedItem & {
  catalogId: string;
  contextProductId: string | null;
  priceVariantId: string | null;
  descriptionId: string | null;
};

export type CommercialDescriptionReference = {
  productId: string;
  descriptionId: string | null;
};

export type CommercialLayoutCollection = CommercialProductCollectionBlockBase & {
  presentation: CommercialProductCollectionBlock['presentation'];
};

export type CommercialLayoutBlock<TReference extends CommercialCatalogReference, TContent = RichContent> =
  | (Omit<CommercialRichTextBlock, 'content'> & { content: TContent })
  | CommercialCardsBlock<TReference>
  | CommercialLayoutCollection
  | CommercialButtonsBlock
  | CommercialTableBlock
  | CommercialFaqBlock;

type CommercialMaterializedConstant =
  | {
      token: string;
      valueType: 'duration' | 'integer';
      value: number;
    }
  | {
      token: string;
      valueType: 'text';
      value: string;
    };

export type CommercialMaterializedConstants =
  readonly CommercialMaterializedConstant[];
