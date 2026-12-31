import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import adminContractTemplates from '../../../../../public/assets/i18n/pl/adminContractTemplates.json';
import common from '../../../../../public/assets/i18n/pl/common.json';
import contractCatalog from '../../../../../public/assets/i18n/pl/contractCatalog.json';
import { contractCatalogBindingEdit } from '../../../core/domain/client-contracts/contract-catalog-binding-edit';
import { contractFieldScope } from '../../../core/domain/client-contracts/contract-field-scope';
import { newContractField } from '../../../core/domain/client-contracts/contract-template-fields';
import {
  createContractConfigurationForm,
  mapContractConfigurationForm,
  patchContractConfigurationForm,
  resetContractConfigurationForm,
} from '../../../core/factories/contract-configuration-form.factory';
import { ContractFieldSource } from './contract-field-source';

describe('Contract field source selection', () => {
  it('keeps intent through Escape and rollback, but only requests changes for a source or a bound removal', async () => {
    TestBed.configureTestingModule({
      imports: [
        ContractFieldSource,
        TranslocoTestingModule.forRoot({
          langs: {
            pl: common,
            'common/pl': common,
            'contractCatalog/pl': contractCatalog,
            'adminContractTemplates/pl': adminContractTemplates,
          },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
    });
    const field = newContractField([], []);
    const draft = { fields: [field], pages: [], placements: [] };
    const edit = contractCatalogBindingEdit(draft, field.id);
    if (!edit) return fail('Expected a configurable field');
    const form = createContractConfigurationForm();
    resetContractConfigurationForm(form, draft);
    const fixture = TestBed.createComponent(ContractFieldSource);
    const ref = fixture.componentRef;
    const requests = jasmine.createSpy('binding request');
    fixture.componentInstance.bindingRequested.subscribe(requests);
    ref.setInput('field', field);
    ref.setInput('form', form.controls.fields.at(0));
    ref.setInput('scope', contractFieldScope(draft.fields, 0));
    ref.setInput('groups', []);
    ref.setInput('editable', true);
    ref.setInput('binding', edit);
    await fixture.whenStable();

    const root: HTMLElement = fixture.nativeElement;
    const [manual, catalog] = root.querySelectorAll<HTMLButtonElement>(
      'button[aria-pressed]',
    );
    expect(manual.getAttribute('aria-pressed')).toBe('true');
    catalog.click();
    fixture.detectChanges();
    expect(catalog.getAttribute('aria-pressed')).toBe('true');
    expect(manual.getAttribute('aria-pressed')).toBe('false');
    const picker = root.querySelector('#contract-source');
    if (!picker) return fail('Expected the catalog selector');
    expect(picker.getAttribute('aria-expanded')).toBe('false');
    for (const code of ['ArrowDown', 'Escape']) {
      picker.dispatchEvent(
        new KeyboardEvent('keydown', { code, key: code, bubbles: true }),
      );
      fixture.detectChanges();
      expect(picker.getAttribute('aria-expanded')).toBe(
        String(code === 'ArrowDown'),
      );
    }
    expect(catalog.getAttribute('aria-pressed')).toBe('true');
    expect(requests).not.toHaveBeenCalled();
    expect(mapContractConfigurationForm(form)).toEqual(draft);

    const source = form.controls.fields.at(0).controls.catalogSource;
    source.setValue('productName');
    expect(requests).toHaveBeenCalledOnceWith('productName');
    patchContractConfigurationForm(form, draft);
    ref.setInput('binding', contractCatalogBindingEdit(draft, field.id));
    fixture.detectChanges();
    expect(source.value).toBeNull();
    expect(catalog.getAttribute('aria-pressed')).toBe('true');
    manual.click();
    fixture.detectChanges();
    expect(requests).toHaveBeenCalledTimes(1);
    expect(manual.getAttribute('aria-pressed')).toBe('true');

    catalog.click();
    fixture.detectChanges();
    resetContractConfigurationForm(form, draft);
    ref.setInput('form', form.controls.fields.at(0));
    fixture.detectChanges();
    expect(manual.getAttribute('aria-pressed')).toBe('true');
    const bound = edit.change('productName');
    if (!bound) return fail('Expected a compatible source');
    patchContractConfigurationForm(form, bound);
    ref.setInput('binding', contractCatalogBindingEdit(bound, field.id));
    fixture.detectChanges();
    manual.click();
    fixture.detectChanges();
    expect(requests.calls.allArgs()).toEqual([['productName'], [null]]);
    expect(catalog.getAttribute('aria-pressed')).toBe('true');
    expect(mapContractConfigurationForm(form)).toEqual(bound);
  });
});
