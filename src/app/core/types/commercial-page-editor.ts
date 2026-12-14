import type { ISelectOption } from '../interfaces/i-select-option';
import type {
  CommercialCatalogReference, CommercialDescriptionReference, CommercialLayoutSection,
  CommercialPageDocumentFields, CommercialProductKind,
} from './commercial-page-builder';
import type { RichContent } from './rich-content';

export type CommercialRootReference = CommercialCatalogReference & { descriptionId: null };
export type CommercialLinkedDescription = CommercialDescriptionReference & { descriptionId: string };
export type CommercialEditorSection = CommercialLayoutSection<CommercialCatalogReference, RichContent | CommercialLinkedDescription>;
export type CommercialEditorBlock = CommercialEditorSection['blocks'][number];
export type CommercialEditorCard = Extract<CommercialEditorBlock, { type: 'cards' }>['items'][number];

export type CommercialPageEditorDocument = CommercialPageDocumentFields & {
  catalogReferences: CommercialRootReference[];
  sections: CommercialEditorSection[];
};

export type CommercialProductOption = ISelectOption<string> & {
  kind: CommercialProductKind | null;
};
