import type {
  ContractField,
  ContractTemplateConfiguration,
} from '../../types/contract-template-configuration';
import {
  getConfigurationIssues,
  hasCompleteConfiguration,
  isContractConfiguration,
} from './contract-template-validation';

describe('Contract template validation', () => {
  const number: ContractField = {
    id: 'number',
    label: 'Numer',
    kind: 'text',
    required: true,
    visibleWhen: null,
    options: [],
    rules: {},
  };
  const text = {
    kind: 'text',
    multiline: false,
    page: 1,
    x: 0,
    y: 0,
    width: 60,
    height: 10,
    font: { family: 'regular', sizePt: 10, minSizePt: 8 },
  } as const;

  it('distinguishes missing repeat slots from invalid fields and placements', () => {
    const show: ContractField = {
      ...number,
      id: 'show',
      label: 'Pokaż',
      kind: 'checkbox',
      formOnly: true,
    };
    const name: ContractField = {
      ...number,
      id: 'name',
      label: 'Imię',
      groupId: 'people',
    };
    const contact: ContractField = {
      ...number,
      id: 'contact',
      label: 'Kontakt',
      kind: 'select',
      optionsFrom: { groupId: 'people', labelFieldId: 'name' },
    };
    const slot = {
      ...text,
      fieldId: 'name',
      page: 2,
      row: { groupId: 'people', index: 1 },
      visibleWhen: { fieldId: 'show', equals: true },
    };
    const draft: ContractTemplateConfiguration = {
      pages: [
        { width: 100, height: 100 },
        { width: 100, height: 100 },
      ],
      contractNumberFieldId: 'number',
      groups: [{ id: 'people', label: 'Osoby', minRows: 0, maxRows: 3 }],
      fields: [number, show, name, contact],
      placements: [
        { ...text, fieldId: 'number' },
        { ...text, fieldId: 'contact', y: 20 },
        slot,
      ],
      layout: {
        maxOutputPages: 3,
        pages: [
          { repeat: null, pageNumber: null },
          { repeat: { groupId: 'people', capacity: 2 }, pageNumber: null },
        ],
      },
    };

    expect(isContractConfiguration(draft)).toBeTrue();
    expect(getConfigurationIssues(draft)).toEqual([
      { code: 'unmapped-field', fieldId: 'name' },
    ]);
    expect(hasCompleteConfiguration(draft, draft.pages)).toBeFalse();

    const complete = {
      ...draft,
      placements: [
        ...draft.placements,
        { ...slot, y: 20, row: { ...slot.row, index: 2 } },
      ],
    };
    expect(getConfigurationIssues(complete)).toEqual([]);
    expect(hasCompleteConfiguration(complete, draft.pages)).toBeTrue();
    expect(
      hasCompleteConfiguration(
        { ...complete, catalogBindings: [] },
        draft.pages,
      ),
    ).toBeTrue();
    expect(
      isContractConfiguration({
        ...complete,
        catalogBindings: [{ fieldId: contact.id, source: 'productId' }],
      }),
    ).toBeFalse();
    expect(
      isContractConfiguration({
        ...complete,
        contractNumberFieldId: contact.id,
      }),
    ).toBeFalse();
    expect(
      isContractConfiguration({
        ...complete,
        fields: [number, show, contact, name],
      }),
    ).toBeFalse();
    expect(
      isContractConfiguration({
        ...complete,
        placements: [...complete.placements, slot],
      }),
    ).toBeFalse();
  });

  it('resolves empty options only for the bound catalog selector', () => {
    const product: ContractField = { ...number, id: 'product', kind: 'select' };
    const config: ContractTemplateConfiguration = {
      fields: [product],
      pages: [{ width: 100, height: 100 }],
      placements: [{ ...text, fieldId: product.id }],
      catalogBindings: [{ fieldId: product.id, source: 'productId' }],
    };
    expect(hasCompleteConfiguration(config, config.pages)).toBeTrue();
    const other = { ...product, id: 'other', formOnly: true };
    const draft = { ...config, fields: [product, other] };
    expect(getConfigurationIssues(draft)).toEqual([
      { code: 'empty-options', fieldId: other.id },
    ]);
    expect(
      isContractConfiguration({
        ...draft,
        catalogBindings: [
          { fieldId: product.id, source: 'productId' },
          { fieldId: other.id, source: 'productId' },
        ],
      }),
    ).toBeFalse();
    expect(
      isContractConfiguration({
        ...config,
        placements: [
          {
            fieldId: product.id,
            page: 1,
            x: 0,
            y: 0,
            width: 10,
            height: 10,
            kind: 'checkbox',
            optionValue: 'fixed',
          },
        ],
      }),
    ).toBeFalse();
  });

  it('requires an addon selector per bound group and allows defaults only on mixed rows', () => {
    const addon: ContractField = {
      ...number,
      id: 'addon',
      groupId: 'lines',
      kind: 'select',
      required: false,
    };
    const quantity: ContractField = {
      ...number,
      id: 'qty',
      groupId: 'lines',
      kind: 'integer',
    };
    const defaultQuantity = { ...quantity, defaultValue: 1 };
    const config: ContractTemplateConfiguration = {
      fields: [addon, defaultQuantity],
      groups: [{ id: 'lines', label: 'Dodatki', minRows: 1, maxRows: 2 }],
      pages: [],
      placements: [],
      catalogBindings: [
        { fieldId: quantity.id, source: 'quantity' },
        { fieldId: addon.id, source: 'addonId' },
      ],
    };
    expect(isContractConfiguration(config)).toBeTrue();
    const requiredAddon = { ...addon, required: true };
    expect(
      isContractConfiguration({ ...config, fields: [requiredAddon, quantity] }),
    ).toBeTrue();
    expect(
      isContractConfiguration({
        ...config,
        fields: [requiredAddon, defaultQuantity],
      }),
    ).toBeFalse();
    expect(isContractConfiguration({ ...config, fields: [addon] })).toBeFalse();
    expect(
      isContractConfiguration({
        ...config,
        fields: [addon, { ...quantity, kind: 'text' }],
      }),
    ).toBeFalse();
    expect(
      isContractConfiguration({
        ...config,
        fields: [addon, quantity],
        catalogBindings: [{ fieldId: quantity.id, source: 'quantity' }],
      }),
    ).toBeFalse();
  });
});
