import type { MaterializedFieldKey, MaterializedReference, MaterializedTaxMode } from '../../types/commercial-materialized';
import type { CommercialLayoutCollection, CommercialLayoutField } from '../../types/commercial-page-builder';
import { commercialPriceGroups, hasCommercialAmount } from './commercial-product-fields';

export function selectCommercialProducts(
  productIds: readonly string[],
  products: readonly MaterializedReference[],
): MaterializedReference[] {
  const productsById = new Map(
    products.map((product) => [product.id, product] as const),
  );

  return productIds.map((productId) => {
    const product = productsById.get(productId);

    if (!product) {
      throw new TypeError(
        `Missing page-local commercial product: ${productId}`,
      );
    }

    return product;
  });
}

export function selectCommercialProductFields(
  fieldIds: readonly string[],
  fields: readonly CommercialLayoutField[],
): CommercialLayoutField[] {
  const fieldsById = new Map(
    fields.map((field) => [field.id, field] as const),
  );

  return fieldIds.map((fieldId) => {
    const field = fieldsById.get(fieldId);

    if (!field) {
      throw new TypeError(`Missing commercial product field: ${fieldId}`);
    }

    return field;
  });
}

export function commercialFieldsForProduct(
  fields: readonly CommercialLayoutField[],
  productId: string,
): CommercialLayoutField[] {
  return fields.filter(field =>
    isCommercialProductFieldVisible(field, productId) &&
    (field.key !== 'description' || field.descriptionRefs.some(link =>
      link.productId === productId && link.descriptionId !== null)),
  );
}

export function commercialTaxModes(
  products: readonly MaterializedReference[],
  block?: CommercialLayoutCollection,
): MaterializedTaxMode[] {
  const fields = block?.presentation.type === 'comparison_table'
    ? selectCommercialProductFields(
        block.presentation.sections.flatMap(section => section.rows.flatMap(row => row.fieldIds)), block.fields,
      )
    : block?.fields;
  const modes = new Set<MaterializedTaxMode>();
  for (const product of products) {
    const hasAmount = (key: MaterializedFieldKey) =>
      commercialPriceGroups(product, key).some(group => group.entries.some(entry => hasCommercialAmount(group, entry)));
    const visible = fields
      ? commercialFieldsForProduct(fields, product.id).some(field => hasAmount(field.key))
      : hasAmount('price');
    if (visible) modes.add(product.taxDisplayMode);
  }
  return [...modes];
}

export function commercialProductFieldLabel(
  field: CommercialLayoutField,
  productId: string,
  defaultLabel: string,
): string {
  return field.labelOverrides.find(
    (override) => override.productId === productId,
  )?.label ?? field.label ?? defaultLabel;
}

export function isCommercialProductFieldVisible(
  field: CommercialLayoutField,
  productId: string,
): boolean {
  return field.productIds === null || field.productIds.includes(productId);
}
