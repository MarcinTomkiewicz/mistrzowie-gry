import {
  COMMERCIAL_ACTION_APPEARANCES, COMMERCIAL_BUILDER_BLOCK_TYPES, COMMERCIAL_BUTTON_LAYOUTS,
  COMMERCIAL_CARD_ORIENTATIONS, COMMERCIAL_ICON_OPTIONS, COMMERCIAL_MANUAL_CARD_COLUMNS, COMMERCIAL_PRODUCT_CARD_COLUMNS,
  COMMERCIAL_PRODUCT_COLLECTION_PRESENTATIONS, COMMERCIAL_PRODUCT_FIELD_KEYS, COMMERCIAL_SECTION_SURFACES,
  COMMERCIAL_TEXT_ALIGNS,
} from '../../configs/commercial-pages.config';
import { isRichContent, isRichContentInlineNode } from '../../domain/rich-content/rich-content.guard';
import type { MaterializedFieldKey, MaterializedPageSection } from '../../types/commercial-materialized';
import type { EdgeReader } from '../../types/edge-contract';
import {
  assertEdgeContract, createEdgeArrayReader, createEdgeLiteralReader, createEdgeNullableReader, readEdgeLiteral,
  readEdgeNullableString, readEdgeObject, readEdgeString,
} from '../../utils/edge-contract';
import { exactKeys } from '../../utils/is-record';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { catalogUniqueArray, readCatalogNullableId, readCatalogPosition } from '../commercial-catalog/catalog-fields';
import { readMaterializedReference } from './materialized-reference.contract';

export const positionedFields = { id: readEdgeString, position: readCatalogPosition };
const readAlign = createEdgeLiteralReader(COMMERCIAL_TEXT_ALIGNS);
const readOrientation = createEdgeLiteralReader(COMMERCIAL_CARD_ORIENTATIONS);
const fieldKeys: MaterializedFieldKey[] = [
  ...COMMERCIAL_PRODUCT_FIELD_KEYS.filter((key) => key !== 'sessions' && key !== 'participantsPerFacilitatorMax' &&
    key !== 'facilitatorCount' && key !== 'tableCount'),
  'meetings', 'facilitators',
];

function readContent(value: unknown, path: string) {
  const source = readEdgeObject(value, path);
  assertEdgeContract(exactKeys(source, ['sections']) && isRichContent(source), path, 'RichContent');
  return source;
}

const readQuestion = createEdgeArrayReader((value, path) => {
  assertEdgeContract(isRichContentInlineNode(value), path, 'a rich text inline node');
  return value;
});
const readText = createStrictEdgeObjectReader({
  ...positionedFields, type: createEdgeLiteralReader(['rich_text']), content: readContent,
});
const readButtons = createStrictEdgeObjectReader({
  ...positionedFields,
  type: createEdgeLiteralReader(['buttons']),
  presentation: createStrictEdgeObjectReader({ layout: createEdgeLiteralReader(COMMERCIAL_BUTTON_LAYOUTS), align: readAlign }),
  buttons: createEdgeArrayReader(createStrictEdgeObjectReader({
    ...positionedFields, label: readEdgeString, route: readEdgeString,
    appearance: createEdgeLiteralReader(COMMERCIAL_ACTION_APPEARANCES),
    iconKey: createEdgeNullableReader(createEdgeLiteralReader(COMMERCIAL_ICON_OPTIONS.map(({ value }) => value))),
  })),
});

const readPlainCard = createStrictEdgeObjectReader({
  ...positionedFields, title: readEdgeString, body: createEdgeNullableReader(readContent),
});
const readCards = createStrictEdgeObjectReader({
  ...positionedFields,
  type: createEdgeLiteralReader(['cards']),
  presentation: createStrictEdgeObjectReader({
    orientation: readOrientation, columns: createEdgeLiteralReader(COMMERCIAL_MANUAL_CARD_COLUMNS),
  }),
  items: createEdgeArrayReader((value, path) => Object.hasOwn(readEdgeObject(value, path), 'catalogId')
    ? readMaterializedReference(value, path) : readPlainCard(value, path)),
});

const readComparison = createStrictEdgeObjectReader({
  type: createEdgeLiteralReader(['comparison_table']),
  sections: createEdgeArrayReader(createStrictEdgeObjectReader({
    ...positionedFields, heading: readEdgeNullableString,
    rows: createEdgeArrayReader(createStrictEdgeObjectReader({
      ...positionedFields, label: readEdgeString, fieldIds: createEdgeArrayReader(readEdgeString),
    })),
  })),
});
const readCollectionCards = createStrictEdgeObjectReader({
  type: createEdgeLiteralReader(['cards']), orientation: readOrientation,
  columns: createEdgeLiteralReader(COMMERCIAL_PRODUCT_CARD_COLUMNS),
});
const readCollectionTable = createStrictEdgeObjectReader({ type: createEdgeLiteralReader(['table']) });
const readCollectionShape = createStrictEdgeObjectReader({
  ...positionedFields, type: createEdgeLiteralReader(['product_collection']),
  productIds: createEdgeArrayReader(readEdgeString),
  fields: createEdgeArrayReader(createStrictEdgeObjectReader({
    ...positionedFields, key: createEdgeLiteralReader(fieldKeys), label: readEdgeNullableString,
    productIds: createEdgeNullableReader(createEdgeArrayReader(readEdgeString)),
    labelOverrides: createEdgeArrayReader(createStrictEdgeObjectReader({ productId: readEdgeString, label: readEdgeString })),
    descriptionRefs: catalogUniqueArray(createStrictEdgeObjectReader({
      productId: readEdgeString, descriptionId: readCatalogNullableId,
    }), ({ productId }) => productId),
  })),
  presentation: (value: unknown, path: string) => {
    const type = readEdgeObject(value, path)['type'];
    switch (readEdgeLiteral(type, path + '.type', COMMERCIAL_PRODUCT_COLLECTION_PRESENTATIONS)) {
      case 'comparison_table': return readComparison(value, path);
      case 'cards': return readCollectionCards(value, path);
      case 'table': return readCollectionTable(value, path);
    }
  },
});

function readCollection(value: unknown, path: string) {
  const collection = readCollectionShape(value, path);
  collection.fields.forEach((field, index) => {
    const ids = field.key === 'description' ? field.productIds ?? collection.productIds : [];
    assertEdgeContract(field.descriptionRefs.length === ids.length &&
      field.descriptionRefs.every(({ productId }) => ids.includes(productId)),
      `${path}.fields[${index}].descriptionRefs`, 'one description selection per applicable product');
  });
  return collection;
}

const readTable = createStrictEdgeObjectReader({
  ...positionedFields, type: createEdgeLiteralReader(['table']),
  columns: createEdgeArrayReader(createStrictEdgeObjectReader({ ...positionedFields, label: readEdgeString })),
  rows: createEdgeArrayReader(createStrictEdgeObjectReader({
    ...positionedFields,
    cells: createEdgeArrayReader(createStrictEdgeObjectReader({ columnId: readEdgeString, content: readContent })),
  })),
});
const readFaq = createStrictEdgeObjectReader({
  ...positionedFields, type: createEdgeLiteralReader(['faq']),
  items: createEdgeArrayReader(createStrictEdgeObjectReader({
    ...positionedFields, question: readQuestion, answer: readContent,
  })),
});

const blocks = {
  rich_text: readText, buttons: readButtons, cards: readCards, product_collection: readCollection, table: readTable, faq: readFaq,
};

export const readMaterializedSections = createEdgeArrayReader(createStrictEdgeObjectReader({
  ...positionedFields, heading: readEdgeNullableString, lead: readEdgeNullableString,
  presentation: createStrictEdgeObjectReader({
    surface: createEdgeLiteralReader(COMMERCIAL_SECTION_SURFACES), textAlign: readAlign,
  }),
  blocks: createEdgeArrayReader((value, path) => {
    const type = readEdgeLiteral(readEdgeObject(value, path)['type'], path + '.type', COMMERCIAL_BUILDER_BLOCK_TYPES);
    return blocks[type](value, path);
  }),
})) satisfies EdgeReader<MaterializedPageSection[]>;
