import { COMMERCIAL_PAGE_NAVIGATION_LABEL_KEYS } from '../../configs/commercial-pages.config';
import type { CommercialPageKey, PublicCommercialPageNavItem } from '../../types/commercial-page';
import { assertEdgeContract, createEdgeArrayReader, readEdgeNullableString, readEdgeString } from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';

function isPageKey(key: string): key is CommercialPageKey {
  return Object.hasOwn(COMMERCIAL_PAGE_NAVIGATION_LABEL_KEYS, key);
}

export function readPageKey(value: unknown, path: string): CommercialPageKey {
  const key = readEdgeString(value, path);
  assertEdgeContract(isPageKey(key), path, 'a commercial page key');
  return key;
}

const readList = createEdgeArrayReader(createStrictEdgeObjectReader({
  key: readPageKey, heading: readEdgeString, menuLabel: readEdgeNullableString, slug: readEdgeString,
}));

export function readPublicPageList(value: unknown): PublicCommercialPageNavItem[] {
  const pages = readList(value, 'pages');
  assertEdgeContract(pages.length === Object.keys(COMMERCIAL_PAGE_NAVIGATION_LABEL_KEYS).length &&
    pages.every(page => page.heading.trim() && page.slug.trim()) &&
    new Set(pages.map(page => page.key)).size === pages.length &&
    new Set(pages.map(page => page.slug)).size === pages.length, 'pages', 'complete commercial navigation');
  return pages;
}
