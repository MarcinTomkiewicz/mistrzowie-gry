import {
  createContractConfigurationForm,
  mapContractConfigurationForm,
  resetContractConfigurationForm,
  patchContractConfigurationForm,
} from '../../factories/contract-configuration-form.factory';
import type {
  ContractField,
  ContractTemplateConfiguration,
} from '../../types/contract-template-configuration';
import { contractCatalogBindingEdit } from './contract-catalog-binding-edit';
import { newContractField } from './contract-template-fields';

describe('Catalog source commands in a staged template', () => {
  const product: ContractField = {
    id: 'product',
    label: 'Produkt',
    kind: 'select',
    required: true,
    visibleWhen: null,
    options: [],
    rules: {},
  };
  const addon: ContractField = {
    ...product,
    id: 'extra',
    label: 'Dodatek',
    groupId: 'lines',
    required: false,
  };
  const quantity: ContractField = {
    ...addon,
    id: 'count',
    label: 'Liczba',
    kind: 'integer',
    defaultValue: 0,
  };
  const legacy: ContractTemplateConfiguration = {
    fields: [product, addon, quantity],
    groups: [{ id: 'lines', label: 'Dodatki', minRows: 0, maxRows: 2 }],
    pages: [],
    placements: [],
  };

  it('creates, reopens, changes and clears a selector in the single legacy form', () => {
    const form = createContractConfigurationForm();
    resetContractConfigurationForm(form, legacy);
    const initial = mapContractConfigurationForm(form);
    const edit = contractCatalogBindingEdit(initial, product.id);
    expect(edit?.choices).toEqual([
      'categoryId',
      'productId',
      'priceVariantId',
    ]);
    expect(edit?.change('addonId')).toBeNull();
    const bound = edit?.change('productId');
    if (!bound) return fail('Expected a product selector');
    patchContractConfigurationForm(form, bound);
    const saved = mapContractConfigurationForm(form);
    expect(saved).toEqual({
      ...legacy,
      catalogBindings: [{ fieldId: product.id, source: 'productId' }],
    });
    resetContractConfigurationForm(form, saved);
    const reopened = contractCatalogBindingEdit(
      mapContractConfigurationForm(form),
      product.id,
    );
    expect(reopened?.dynamic).toBeTrue();
    expect(reopened?.allowDefault).toBeFalse();
    const replaced = reopened?.change('categoryId');
    if (!replaced) return fail('Expected a category selector');
    expect(replaced.catalogBindings).toEqual([
      { fieldId: product.id, source: 'categoryId' },
    ]);
    const cleared = contractCatalogBindingEdit(replaced, product.id)?.change(
      null,
    );
    if (!cleared) return fail('Expected removal');
    patchContractConfigurationForm(form, cleared);
    expect(mapContractConfigurationForm(form)).toEqual({
      ...legacy,
      catalogBindings: [],
    });
    expect(initial).toEqual(legacy);
  });

  for (const unfinished of [
    newContractField(legacy.fields, legacy.groups ?? []),
    { ...product, id: 'local', options: [{ value: 'option_1', label: '' }] },
  ]) {
    it(`allows binding and removal but blocks saving an unfinished ${unfinished.kind} field`, () => {
      const form = createContractConfigurationForm();
      const draft = { ...legacy, fields: [...legacy.fields, unfinished] };
      resetContractConfigurationForm(form, draft);
      expect(form.hasError('contractConfiguration')).toBeTrue();

      const edit = contractCatalogBindingEdit(
        mapContractConfigurationForm(form),
        product.id,
      );
      expect(edit?.choices).toContain('productId');
      expect(edit?.change('addonId')).toBeNull();
      const bound = edit?.change('productId');
      if (!bound) return fail('An unrelated label blocked binding');
      patchContractConfigurationForm(form, bound);
      expect(form.hasError('contractConfiguration')).toBeTrue();
      expect(form.controls.catalogBindings.value).toEqual([
        { fieldId: product.id, source: 'productId' },
      ]);

      const current = contractCatalogBindingEdit(
        mapContractConfigurationForm(form),
        product.id,
      );
      expect(current?.canRemove).toBeTrue();
      const cleared = current?.change(null);
      if (!cleared) return fail('An unrelated label blocked removal');
      patchContractConfigurationForm(form, cleared);
      expect(mapContractConfigurationForm(form)).toEqual({
        ...draft,
        catalogBindings: [],
      });
      expect(form.hasError('contractConfiguration')).toBeTrue();

      const { options, label } = form.controls.fields.at(
        legacy.fields.length,
      ).controls;
      (options.length ? options.at(0).controls.label : label).setValue('Nazwa');
      expect(form.valid).toBeTrue();
    });
  }

  it('protects the group selector and mixed defaults until dependent fields are unbound', () => {
    expect(
      contractCatalogBindingEdit(legacy, quantity.id)?.change('quantity'),
    ).toBeNull();
    const group = contractCatalogBindingEdit(legacy, addon.id);
    expect(group?.choices).toEqual(['addonId']);
    const mixed = group?.change('addonId');
    if (!mixed) return fail('Expected optional addon selector');
    const variant = { ...addon, id: 'variant' };
    const withVariant = { ...mixed, fields: [...mixed.fields, variant] };
    const price = contractCatalogBindingEdit(withVariant, variant.id);
    expect(price?.choices).toEqual(['priceVariantId']);
    const selected = price?.change('priceVariantId');
    if (!selected) return fail('Expected grouped price selector');
    expect(
      contractCatalogBindingEdit(selected, variant.id)?.allowDefault,
    ).toBeFalse();
    const count = contractCatalogBindingEdit(mixed, quantity.id);
    const bound = count?.change('quantity');
    if (!bound) return fail('Expected a bound quantity');
    const selector = contractCatalogBindingEdit(bound, addon.id);
    expect(selector?.canRemove).toBeFalse();
    expect(selector?.change(null)).toBeNull();
    expect(selector?.change('priceVariantId')).toBeNull();
    expect(selector?.canToggleRequired).toBeFalse();
    const value = contractCatalogBindingEdit(bound, quantity.id);
    expect(value?.allowDefault).toBeTrue();
    expect(value?.change('productName')).toBeNull();
    expect(value?.change('meetingCount')?.catalogBindings).toEqual([
      { fieldId: addon.id, source: 'addonId' },
      { fieldId: quantity.id, source: 'meetingCount' },
    ]);
    expect(value?.change(null)).toEqual(mixed);
    const required = {
      ...legacy,
      fields: [product, { ...addon, required: true }, quantity],
    };
    const exclusive = contractCatalogBindingEdit(required, addon.id)?.change(
      'addonId',
    );
    if (!exclusive) return fail('Expected mandatory addon selector');
    expect(
      contractCatalogBindingEdit(exclusive, quantity.id)?.change('quantity'),
    ).toBeNull();
  });

  it('keeps local options and rejects duplicate selectors, calculations and incompatible defaults', () => {
    const other = { ...product, id: 'other' };
    const fixed = {
      ...product,
      id: 'fixed',
      options: [{ value: 'paid', label: 'Płatny' }],
    };
    const text: ContractField = {
      ...product,
      kind: 'text',
      id: 'name',
      defaultValue: 'Własny',
    };
    const calculated: ContractField = {
      ...product,
      kind: 'text',
      id: 'calc',
      rules: { calculation: { kind: 'literal', value: 'A' } },
    };
    const label: ContractField = {
      ...product,
      id: 'label',
      kind: 'text',
      groupId: 'lines',
    };
    const lookup = {
      ...product,
      id: 'lookup',
      optionsFrom: { groupId: 'lines', labelFieldId: label.id },
    };
    const draft: ContractTemplateConfiguration = {
      ...legacy,
      fields: [
        product,
        other,
        fixed,
        text,
        calculated,
        addon,
        quantity,
        label,
        lookup,
      ],
      catalogBindings: [{ fieldId: product.id, source: 'productId' }],
    };
    expect(
      contractCatalogBindingEdit(draft, other.id)?.change('productId'),
    ).toBeNull();
    expect(
      contractCatalogBindingEdit(draft, text.id)?.change('productName'),
    ).toBeNull();
    expect(
      contractCatalogBindingEdit(draft, calculated.id)?.change('itemName'),
    ).toBeNull();
    expect(
      contractCatalogBindingEdit(draft, lookup.id)?.change('categoryId'),
    ).toBeNull();
    const local = contractCatalogBindingEdit(draft, fixed.id);
    expect(local?.change('categoryId')).toBeNull();
    const bound = local?.change('availability');
    if (!bound) return fail('Expected a static text mapping');
    expect(bound.fields).toEqual(draft.fields);
    expect(
      contractCatalogBindingEdit(bound, fixed.id)?.canChangeKind('text'),
    ).toBeFalse();
    expect(contractCatalogBindingEdit(bound, fixed.id)?.change(null)).toEqual(
      draft,
    );
  });
});
