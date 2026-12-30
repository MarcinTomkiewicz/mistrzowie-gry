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
  it('distinguishes missing repeat slots from invalid fields and placements', () => {
    const number: ContractField = {
      id: 'number',
      label: 'Numer',
      kind: 'text',
      required: true,
      visibleWhen: null,
      options: [],
      rules: {},
    };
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
});
