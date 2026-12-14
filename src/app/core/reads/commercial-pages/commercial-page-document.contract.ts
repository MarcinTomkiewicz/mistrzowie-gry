import type { CommercialPageDocument, PublicCommercialPageDocument } from '../../types/commercial-page';
import { assertEdgeContract, readEdgeBoolean, readEdgeString } from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { checkPageLayout } from './commercial-layout-check';
import { materializedLayoutFields, pageDocumentFields, pageSeoFields } from './commercial-materialized.contract';
import { readPageKey } from './commercial-navigation.contract';
import { pageIdentityFields, pageRevisionFields, readMaterializedTaxMode } from './commercial-page-list.contract';

const readDocument = createStrictEdgeObjectReader({
  ...materializedLayoutFields,
  page: createStrictEdgeObjectReader({
    ...pageDocumentFields,
    id: pageIdentityFields.id,
    key: readPageKey,
    locale: pageIdentityFields.locale,
    kind: pageIdentityFields.kind,
    navigationLabel: pageIdentityFields.navigationLabel,
    requestedSlug: readEdgeString,
    resolvedFromAlias: readEdgeBoolean,
    seo: createStrictEdgeObjectReader({ ...pageSeoFields, canonicalUrl: readEdgeString }),
    taxDisplayMode: readMaterializedTaxMode,
    effectiveFrom: pageRevisionFields.effectiveFrom,
    publishedAt: pageRevisionFields.publishedAt,
  }),
});

export function readCommercialPageDocument(value: unknown, path: string): CommercialPageDocument {
  const document = readDocument(value, path);
  const { page } = document;
  assertEdgeContract((page.kind === 'offer') === (page.categoryId !== null), path + '.page.categoryId', 'the page category');
  assertEdgeContract(page.seo.canonicalUrl === '/offer/' + page.slug, path + '.page.seo.canonicalUrl', 'the canonical route');
  checkPageLayout(document, path);
  return document;
}

export function checkPublishedDocument(document: CommercialPageDocument): asserts document is PublicCommercialPageDocument {
  const { heading, seo, slug, effectiveFrom, publishedAt } = document.page;
  assertEdgeContract(!!heading?.trim() && !!slug.trim() && !!seo.title?.trim() && !!seo.description?.trim() &&
    effectiveFrom !== null && publishedAt !== null, 'document.page', 'complete published page metadata');
}

export function readPublicPage(
  value: unknown, requestedSlug: string, locale: string,
): PublicCommercialPageDocument | null {
  if (value === null) return null;
  const document = readCommercialPageDocument(value, 'document');
  const { page } = document;
  assertEdgeContract(page.locale === locale && page.requestedSlug === requestedSlug &&
    page.resolvedFromAlias === (page.slug !== requestedSlug), 'document.page', 'the requested locale and slug');
  checkPublishedDocument(document);
  return document;
}
