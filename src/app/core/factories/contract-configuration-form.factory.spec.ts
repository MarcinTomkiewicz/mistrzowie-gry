import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { CONTRACTS_ENDPOINT } from '../configs/admin-contract-templates.config';
import { contractCatalogBindingEdit } from '../domain/client-contracts/contract-catalog-binding-edit';
import { updateContractFields } from '../domain/client-contracts/contract-template-fields';
import { hasCompleteConfiguration } from '../domain/client-contracts/contract-template-validation';
import { AdminContractTemplates } from '../services/admin-contract-templates/admin-contract-templates';
import { Supabase } from '../services/supabase/supabase';
import type { ContractConfiguration } from '../types/contract-template';
import type {
  ContractField,
  ContractPlacement,
  ContractTemplateConfiguration,
} from '../types/contract-template-configuration';
import {
  createContractConfigurationForm,
  mapContractConfigurationForm,
  patchContractConfigurationForm,
  resetContractConfigurationForm,
} from './contract-configuration-form.factory';

describe('Staged contract configuration', () => {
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
    id: 'addon',
    label: 'Dodatek',
    groupId: 'lines',
    required: false,
  };
  const quantity: ContractField = {
    ...addon,
    id: 'qty',
    label: 'Liczba',
    kind: 'integer',
    formOnly: true,
    defaultValue: 0,
  };
  const productPlacement: ContractPlacement = {
    fieldId: product.id,
    page: 1,
    x: 0,
    y: 0,
    width: 60,
    height: 10,
    kind: 'text',
    multiline: false,
    font: { family: 'regular', sizePt: 10, minSizePt: 8 },
  };
  const draft = {
    fields: [product, addon, quantity],
    groups: [{ id: 'lines', label: 'Dodatki', minRows: 0, maxRows: 1 }],
    pages: [{ width: 100, height: 100 }],
    placements: [
      {
        ...productPlacement,
        fieldId: addon.id,
        y: 20,
        row: { groupId: 'lines', index: 1 },
      },
      productPlacement,
    ],
    catalogBindings: [
      { fieldId: quantity.id, source: 'quantity' },
      { fieldId: product.id, source: 'productId' },
      { fieldId: addon.id, source: 'addonId' },
    ],
  } satisfies ContractTemplateConfiguration;

  it('keeps bindings and the mixed-row default through copy, edit, save and reopen with revision checks', async () => {
    const invoke = jasmine.createSpy('invoke');
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Supabase,
          useValue: { client: () => ({ functions: { invoke } }) },
        },
      ],
    });
    const api = TestBed.inject(AdminContractTemplates);
    const target: ContractConfiguration = {
      template_id: 'fa452ffc-10bc-43f9-ae8d-4c327e2a563f',
      family: 'event',
      status: 'staged',
      pdf_sha256: 'a'.repeat(64),
      configuration_revision: 2,
      configuration: null,
      configuration_updated_at: null,
    };
    const copied = {
      ...target,
      configuration: draft,
      configuration_revision: 3,
      configuration_updated_at: '2026-12-30T00:00:00Z',
    };
    const source = {
      ...copied,
      template_id: '9aefe856-173f-4f4f-91be-57b20da6d028',
      configuration_revision: 8,
    };
    const identity = {
      template_id: target.template_id,
      pdf_sha256: target.pdf_sha256,
    };
    invoke.and.resolveTo({ error: null, data: { ok: true, data: copied } });
    const copy = await firstValueFrom(
      api.copyConfiguration(target, source, draft.pages),
    );
    expect(invoke).toHaveBeenCalledWith(CONTRACTS_ENDPOINT, {
      method: 'POST',
      body: {
        ...identity,
        action: 'copyTemplateConfiguration',
        expected_revision: 2,
        source_template_id: source.template_id,
        source_revision: 8,
        pages: draft.pages,
      },
    });
    if (!copy.configuration) return fail('Missing copied configuration');
    const form = createContractConfigurationForm();
    resetContractConfigurationForm(form, copy.configuration);
    const initial = mapContractConfigurationForm(form);
    expect(initial).toEqual(draft);

    const fields = [{ ...product, label: 'Usługa' }, addon, quantity];
    const change = updateContractFields(initial, fields);
    if (!change) return fail('Expected a compatible field edit');
    patchContractConfigurationForm(
      form,
      change.configuration,
      change.retainedIndices,
    );
    const edited = { ...draft, fields };
    const sent = mapContractConfigurationForm(form);
    await expectAsync(
      firstValueFrom(api.saveConfiguration(copy, sent)),
    ).toBeRejectedWithError(/next configuration revision/);
    const saved = {
      ...copied,
      configuration: edited,
      configuration_revision: 4,
    };
    invoke.and.resolveTo({ error: null, data: { ok: true, data: saved } });
    const revision = await firstValueFrom(api.saveConfiguration(copy, sent));
    expect(invoke).toHaveBeenCalledWith(CONTRACTS_ENDPOINT, {
      method: 'POST',
      body: {
        ...identity,
        action: 'saveTemplateConfiguration',
        expected_revision: 3,
        configuration: edited,
      },
    });
    const reopened = await firstValueFrom(api.readCurrentRevision(revision));
    if (!reopened.configuration) return fail('Missing saved configuration');
    resetContractConfigurationForm(form, reopened.configuration);
    const mapped = mapContractConfigurationForm(form);
    expect(mapped).toEqual(edited);
    expect(hasCompleteConfiguration(mapped, draft.pages)).toBeTrue();

    const active = {
      template_id: target.template_id,
      family: target.family,
      status: 'active',
    };
    invoke.and.resolveTo({ error: null, data: { ok: true, data: active } });
    await firstValueFrom(api.approve(reopened));
    expect(invoke).toHaveBeenCalledWith(CONTRACTS_ENDPOINT, {
      method: 'POST',
      body: {
        ...identity,
        action: 'approveTemplate',
        expected_revision: 4,
        confirm_preview: true,
      },
    });
  });

  it('commits only accepted source requests and restores the previous selection on rejection', () => {
    const form = createContractConfigurationForm();
    resetContractConfigurationForm(form, draft);
    const source = form.controls.fields.at(0).controls.catalogSource;
    const edit = contractCatalogBindingEdit(draft, product.id);
    expect(source.value).toBe('productId');
    const requests = jasmine.createSpy('source request');
    const subscription = source.valueChanges.subscribe(requests);

    source.setValue('addonId');
    expect(edit?.change(source.value)).toBeNull();
    expect(mapContractConfigurationForm(form)).toEqual(draft);
    patchContractConfigurationForm(form, draft);
    expect(source.value).toBe('productId');

    source.setValue('categoryId');
    const change = edit?.change(source.value);
    if (!change) return fail('Expected a compatible source');
    expect(mapContractConfigurationForm(form)).toEqual(draft);
    patchContractConfigurationForm(form, change);
    expect(mapContractConfigurationForm(form)).toEqual(change);
    const manual = contractCatalogBindingEdit(change, product.id)?.change(null);
    if (!manual) return fail('Expected manual entry');
    patchContractConfigurationForm(form, manual);
    expect(source.value).toBeNull();
    expect(mapContractConfigurationForm(form)).toEqual({
      ...draft,
      catalogBindings: draft.catalogBindings.filter(
        ({ fieldId }) => fieldId !== product.id,
      ),
    });
    expect(requests.calls.allArgs()).toEqual([['addonId'], ['categoryId']]);
    subscription.unsubscribe();
  });

  it('clears bindings without introducing an absent key or losing an explicit empty list', () => {
    const form = createContractConfigurationForm();
    const legacy = {
      pages: draft.pages,
      placements: [productPlacement],
      fields: [{ ...product, kind: 'text', defaultValue: 'Własny' }],
    } satisfies ContractTemplateConfiguration;
    resetContractConfigurationForm(form, draft);
    patchContractConfigurationForm(form, { ...legacy, catalogBindings: [] });
    expect(mapContractConfigurationForm(form)).toEqual({
      ...legacy,
      catalogBindings: [],
    });
    form.markAsDirty();
    form.markAsTouched();
    resetContractConfigurationForm(form, legacy);
    expect(mapContractConfigurationForm(form)).toEqual(legacy);
    expect(form.pristine && form.untouched).toBeTrue();
    expect(form.valid).toBeTrue();
  });

  it('removes only the deleted targets and retains the placement control for surviving fields', () => {
    const form = createContractConfigurationForm();
    resetContractConfigurationForm(form, draft);
    const placement = form.controls.placements.at(1);
    const changed = updateContractFields(draft, [product, addon]);
    if (!changed) return fail('Expected field removal');
    expect(changed.configuration.catalogBindings).toEqual(
      draft.catalogBindings.slice(1),
    );
    const remaining = updateContractFields(
      changed.configuration,
      [product],
      [],
    );
    if (!remaining) return fail('Expected group removal');
    patchContractConfigurationForm(
      form,
      remaining.configuration,
      remaining.retainedIndices,
    );
    expect(form.controls.placements.at(0)).toBe(placement);
    expect(mapContractConfigurationForm(form)).toEqual({
      ...draft,
      fields: [product],
      groups: [],
      placements: [productPlacement],
      catalogBindings: [draft.catalogBindings[1]],
    });
    expect(form.valid).toBeTrue();
  });

  it('rejects orphaned group bindings and incompatible edits without unbinding surviving fields', () => {
    expect(updateContractFields(draft, [product, quantity])).toBeNull();
    expect(
      updateContractFields(draft, [
        product,
        { ...addon, required: true },
        quantity,
      ]),
    ).toBeNull();
    expect(
      updateContractFields(draft, [
        { ...product, kind: 'text' },
        addon,
        quantity,
      ]),
    ).toBeNull();
    expect(
      updateContractFields(draft, [
        { ...product, defaultValue: 'x' },
        addon,
        quantity,
      ]),
    ).toBeNull();
  });
});
