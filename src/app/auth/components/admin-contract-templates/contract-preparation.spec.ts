import { getDebugNode, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroupDirective } from '@angular/forms';
import { FormField } from '@angular/forms/signals';
import { By } from '@angular/platform-browser';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Select } from 'primeng/select';
import { NEVER, of, Subject, throwError } from 'rxjs';

import adminContractTemplates from '../../../../../public/assets/i18n/pl/adminContractTemplates.json';
import common from '../../../../../public/assets/i18n/pl/common.json';
import { createContractFamilySnapshot } from '../../../core/domain/client-contracts/contract-family-snapshot';
import {
  readFamilies,
  readTemplates,
} from '../../../core/reads/client-contracts/admin-contract-templates.contract';
import { readFamilyContexts } from '../../../core/reads/client-contracts/contract-family-context.contract';
import { readCatalogState } from '../../../core/reads/commercial-catalog/commercial-catalog.contract';
import { AdminStaffingRealizationRead } from '../../../core/reads/staffing/admin-staffing-realization-read';
import { AdminContractAgreements } from '../../../core/services/admin-contract-templates/admin-contract-agreements';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import { ContractPdfGenerator } from '../../../core/services/admin-contract-templates/contract-pdf-generator';
import { CommercialCatalogAdmin } from '../../../core/services/commercial-catalog/commercial-catalog-admin';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ContractAgreementEdit } from '../../../core/types/contract-agreement';
import type { ContractTemplate } from '../../../core/types/contract-template';
import type { ContractTemplateConfiguration } from '../../../core/types/contract-template-configuration';
import { RpcError } from '../../../core/types/rpc-error';
import { ContractAgreementSave } from './contract-agreement-save';
import { ContractPreparation } from './contract-preparation';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractTemplatesFacade } from './contract-templates-facade';

describe('Contract preparation selection', () => {
  const now = '2026-12-31T10:00:00Z';
  const id = (n: number) =>
    '50aa904c-a869-400d-bc62-' + String(n).padStart(12, '0');
  const categoryId = id(1);
  const inactive = { mode: 'not_applicable', presetId: null, value: null };
  const published = {
    categories: [categoryId, id(2)].map((id, position) => ({
      id,
      data: {
        name: position ? 'Szkoła' : 'Klub',
        archived: false,
        position,
        taxDisplayMode: 'gross',
      },
    })),
    items: [id(3), id(4), id(5)].map((productId, position) => ({
      id: productId,
      kind: 'product',
      categoryId,
      data: {
        name: ['Warsztat', 'Cykl', 'Archiwum'][position],
        position,
        archived: position === 2,
        classification: 'product',
        descriptions: [],
        prices: [
          {
            id: id(30 + position),
            label: null,
            primary: true,
            billingPeriod: 'session',
            quantityRange: null,
            chargeMode: 'selected',
            status: 'active',
            parameters: {},
            price: {
              type: 'fixed',
              amount: 100,
              currency: 'PLN',
              unit: 'session',
              note: null,
            },
          },
        ],
        duration: inactive,
        participants: inactive,
        meetings: inactive,
        facilitators: null,
        settlementPartyIds: [],
        addonPolicy: null,
        variantParameterKeys: [],
      },
    })),
    rules: [],
    settlementParties: [],
    servicePresets: [],
    descriptionDefinitions: [],
    logisticsPolicies: [],
  };
  const state = readCatalogState(
    {
      draftRevision: 9,
      publishedRevision: 7,
      previewedRevision: null,
      previewFingerprint: null,
      publishedAt: now,
      published,
      draft: { ...published, categories: [], items: [] },
    },
    'catalog',
  );
  const families = readFamilies(
    ['manual', 'required', 'optional', 'category', 'staged', 'archived'].map(
      (family, i) => ({
        family,
        family_id: id(10 + i),
        label: family,
        created_at: now,
        can_delete: false,
        delete_blockers: ['TEMPLATE_REFERENCES'],
      }),
    ),
    'families',
  );
  const templates = readTemplates(
    families.map(({ family }, i) => ({
      family,
      template_id: id(20 + i),
      status: i === 4 ? 'staged' : 'active',
      pdf_sha256: 'a'.repeat(64),
      size_bytes: 1,
      original_filename: family + '.pdf',
      created_at: now,
      approved_at: i === 4 ? null : now,
      can_delete: false,
    })),
    'templates',
  );
  const list = readFamilyContexts(
    {
      catalogRevision: 7,
      contexts: families.map(({ family_id }, i) => ({
        familyId: family_id,
        revision: i ? 1 : 0,
        updatedAt: i ? now : null,
        categoryId: i === 0 ? null : i === 3 ? id(2) : categoryId,
        categoryStatus: i ? 'available' : 'unlinked',
        allowCategoryOnly: i === 2 || i === 3,
        products: [[], [3, 5], [3, 4], [], [4], [5]][i].map((n) => ({
          productId: id(n),
          status: n === 5 ? 'archived' : 'available',
        })),
      })),
    },
    'list',
  );
  const configuration: ContractTemplateConfiguration = {
    pages: [{ width: 100, height: 100 }],
    contractNumberFieldId: 'number',
    fields: ['number', 'client'].map((id) => ({
      id,
      label: id,
      kind: 'text',
      required: true,
      visibleWhen: null,
      options: [],
      rules: {},
    })),
    placements: ['number', 'client'].map((fieldId, i) => ({
      fieldId,
      kind: 'text',
      multiline: false,
      page: 1,
      x: 0,
      y: i * 20,
      width: 60,
      height: 10,
      font: { family: 'regular', sizePt: 10, minSizePt: 8 },
    })),
  };
  function snapshot(template: ContractTemplate) {
    return {
      original_filename: template.original_filename,
      pages: configuration.pages,
      pdfBytes: new ArrayBuffer(1),
      revision: {
        template_id: template.template_id,
        family: template.family,
        status: template.status,
        pdf_sha256: template.pdf_sha256,
        configuration_revision: 1,
        configuration: structuredClone(configuration),
        configuration_updated_at: now,
      },
    };
  }
  const loadTemplate = jasmine
    .createSpy('loadTemplate')
    .and.callFake((template: ContractTemplate) => of(snapshot(template)));
  const getFormSections = jasmine.createSpy('getFormSections');
  const readEdit = jasmine.createSpy('readEdit');
  const generate = jasmine.createSpy('generate');
  const start = jasmine.createSpy('start');
  const loading = signal(false);
  const refreshCatalog = jasmine.createSpy('refresh');
  const decision = jasmine.createSpy('discard');
  const listFamilyContexts = jasmine.createSpy('listFamilyContexts');
  const locked = signal(false);
  let fixture: ComponentFixture<ContractPreparation>;
  let root: HTMLElement;
  beforeEach(() => {
    loadTemplate.calls.reset();
    getFormSections.calls.reset();
    getFormSections.and.returnValue(of({ sections: [] }));
    generate.calls.reset();
    generate.and.returnValue(
      of({
        status: 'filled',
        pdf: new Blob(['preview'], { type: 'application/pdf' }),
      }),
    );
    start.calls.reset();
    loading.set(false);
    refreshCatalog.and.stub();
    listFamilyContexts.calls.reset();
    listFamilyContexts.and.returnValue(of(list));
    decision.calls.reset();
    decision.and.returnValue(NEVER);
    locked.set(false);
    TestBed.configureTestingModule({
      imports: [
        ContractPreparation,
        TranslocoTestingModule.forRoot({
          langs: {
            pl: common,
            'common/pl': common,
            'adminContractTemplates/pl': adminContractTemplates,
          },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [
        ContractPreparationFacade,
        {
          provide: ContractTemplatesFacade,
          useValue: {
            families: signal(families),
            templates: signal(templates),
            loading,
            loadFailed: signal(false),
            refresh: refreshCatalog,
          },
        },
        {
          provide: AdminContractTemplates,
          useValue: {
            listFamilyContexts,
            loadTemplate,
            getFormSections,
          },
        },
        { provide: CommercialCatalogAdmin, useValue: { get: () => of(state) } },
        {
          provide: ContractAgreementSave,
          useValue: {
            state: () => ({ status: locked() ? 'saving' : 'idle' }),
            blocksExit: locked,
            bindContext: jasmine.createSpy('bindContext'),
            start,
            reset: () => locked.set(false),
          },
        },
        { provide: UiConfirm, useValue: { modalDecision: decision } },
        { provide: UiToast, useValue: {} },
        { provide: AdminContractAgreements, useValue: { readEdit } },
        { provide: ContractPdfGenerator, useValue: { generate } },
        { provide: AdminStaffingRealizationRead, useValue: {} },
      ],
    });
  });
  async function render() {
    fixture = TestBed.createComponent(ContractPreparation);
    root = fixture.nativeElement;
    await fixture.whenStable();
  }
  function picker(name: string) {
    const element = fixture.debugElement
      .queryAll(By.directive(Select))
      .find(
        (node) =>
          node.injector.get(Select).inputId() ===
          'contract-preparation-' + name,
      );
    if (!element) throw new Error('Missing selector: ' + name);
    return {
      select: element.injector.get(Select),
      field: element.injector.get(FormField).state,
    };
  }
  function labels(select: Select) {
    return select.options()?.map((option) => select.getOptionLabel(option));
  }
  async function choose(name: string, label: string) {
    const { select } = picker(name);
    const option: unknown = select
      .options()
      ?.find((entry) => select.getOptionLabel(entry) === label);
    if (!option || select.$disabled()) throw new Error('Unavailable: ' + label);
    select.onOptionSelect(new Event('click'), option, false);
    select.onInputBlur(new Event('blur'));
    await fixture.whenStable();
  }
  async function clickAction(label: string) {
    const button = Array.from(root.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    );
    if (!button) throw new Error('Missing action: ' + label);
    button.click();
    await fixture.whenStable();
  }

  async function manualDraft() {
    await render();
    await choose('family', 'manual');
    const input = root.querySelector<HTMLInputElement>(
      'app-contract-values-form input:not([disabled])',
    );
    if (!input) throw new Error('Missing manual field');
    input.value = 'Anna';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    return input;
  }

  function submitValues() {
    const form = root.querySelector('app-contract-values-form form');
    if (!form) throw new Error('Missing values form');
    form.dispatchEvent(new Event('submit', { cancelable: true }));
  }

  async function acceptPreview() {
    const facade = TestBed.inject(ContractPreparationFacade);
    submitValues();
    const preview = facade.preview();
    if (!preview) throw new Error('Missing preview');
    facade.recordPreviewResult({ url: preview.url, status: 'rendered' });
    facade.closePreview();
    await fixture.whenStable();
    expect(facade.previewAccepted()).toBeTrue();
    expect(root.textContent).toContain(adminContractTemplates.agreement.save);
    return facade;
  }

  async function refresh(action?: string) {
    const response = new Subject<typeof list>();
    listFamilyContexts.and.returnValue(response);
    refreshCatalog.and.callFake(() => loading.set(true));
    if (action) await clickAction(action);
    else refreshCatalog();
    expect(loading()).toBeTrue();
    await fixture.whenStable();
    loading.set(false);
    await fixture.whenStable();
    return response;
  }

  it('uses publication order, requires a real choice for shared products and resets the Signal Form', async () => {
    await render();
    expect(picker('product').select.$disabled()).toBeTrue();
    expect(labels(picker('category').select)).toEqual(['Klub', 'Szkoła']);
    expect(labels(picker('family').select)).toEqual([
      'manual',
      'required',
      'optional',
      'category',
    ]);
    await choose('category', 'Klub');
    expect(picker('category').field().value()).toBe(categoryId);
    const product = picker('product');
    expect(labels(product.select)).toEqual([
      adminContractTemplates.familyContext.categoryOnly,
      'Warsztat',
      'Cykl',
    ]);
    await choose('product', 'Warsztat');
    expect(product.field().value()).toEqual({ id: id(3) });
    expect(product.field().dirty()).toBeTrue();
    expect(product.field().touched()).toBeTrue();
    expect(labels(picker('family').select)).toEqual(['required', 'optional']);
    expect(root.textContent).not.toContain('.pdf');
    await choose('family', 'required');
    expect(root.textContent).toContain('required.pdf');
    expect(loadTemplate).not.toHaveBeenCalled();
    await clickAction(common.actions.clear);
    expect(picker('family').field().value()).toBeNull();
    expect(picker('product').field().dirty()).toBeFalse();
    expect(picker('product').field().touched()).toBeFalse();
    expect(root.textContent).not.toContain('.pdf');
    await choose('category', 'Klub');
    await choose('product', 'Cykl');
    expect(root.textContent).toContain('optional.pdf');
    expect(loadTemplate).not.toHaveBeenCalled();
  });

  it('resolves family first, including only a category, optional products and a single available product', async () => {
    await render();
    await choose('family', 'optional');
    expect(root.textContent).toContain('Klub');
    expect(root.textContent).not.toContain('.pdf');
    await choose('product', adminContractTemplates.familyContext.categoryOnly);
    expect(root.textContent).toContain('optional.pdf');
    expect(picker('product').field().value()).toEqual({ id: null });
    await clickAction(common.actions.clear);
    await choose('family', 'required');
    expect(root.textContent).toContain('Warsztat');
    expect(root.textContent).toContain('required.pdf');
    await clickAction(common.actions.clear);
    await choose('category', 'Szkoła');
    expect(root.textContent).toContain('category.pdf');
    expect(root.textContent).toContain(
      adminContractTemplates.familyContext.categoryOnly,
    );
    expect(loadTemplate).not.toHaveBeenCalled();
  });

  it('loads the unlinked template only, locks choices during save and respects manual discard decisions', async () => {
    const input = await manualDraft();
    expect(loadTemplate).toHaveBeenCalledOnceWith(templates[0], 'generator');
    expect(root.textContent).toContain(common.values.unlinked);
    locked.set(true);
    await fixture.whenStable();
    expect(picker('family').select.$disabled()).toBeTrue();
    locked.set(false);
    await fixture.whenStable();
    decision.and.returnValue(of(false));
    await choose('family', 'optional');
    expect(decision).toHaveBeenCalledTimes(1);
    expect(picker('family').field().value()).toBe(families[0].family_id);
    expect(input.value).toBe('Anna');
    expect(root.contains(input)).toBeTrue();
    decision.and.returnValue(of(true));
    await clickAction(common.actions.clear);
    expect(root.contains(input)).toBeFalse();
    expect(loadTemplate).toHaveBeenCalledTimes(1);
  });

  it('keeps errors and mismatched publications distinct from a manual template', async () => {
    listFamilyContexts.and.returnValue(throwError(() => new Error('offline')));
    await render();
    expect(root.textContent).toContain(
      adminContractTemplates.familyContext.loadFailed,
    );
    expect(root.querySelector('p-select')).toBeNull();
    expect(loadTemplate).not.toHaveBeenCalled();
    expect(
      createContractFamilySnapshot(
        families,
        { ...list, catalogRevision: 8 },
        state,
      ),
    ).toBeNull();
    expect(
      createContractFamilySnapshot(families.slice(1), list, state),
    ).toBeNull();
    expect(
      createContractFamilySnapshot(families, list, {
        ...state,
        published: state.draft,
      }),
    ).toBeNull();
  });

  it('rejects a new save from an open dialog as soon as the context is lost, before effects run', async () => {
    const allocation = new Subject<string>();
    const allocate = jasmine.createSpy('allocate').and.returnValue(allocation);
    const saveAgreement = jasmine.createSpy('saveAgreement');
    TestBed.overrideProvider(ContractAgreementSave, {
      useFactory: () => new ContractAgreementSave(),
    });
    TestBed.overrideProvider(AdminContractAgreements, {
      useValue: { listCounterparties: () => of([]), allocate, saveAgreement },
    });
    TestBed.overrideProvider(AdminStaffingRealizationRead, {
      useValue: { getList: () => of([]) },
    });
    const input = await manualDraft();
    const facade = await acceptPreview();
    const dialogForm = () => {
      const element = document
        .getElementById('agreement-party-label')
        ?.closest('form');
      if (!element) throw new Error('Missing agreement dialog');
      return element;
    };
    await clickAction(adminContractTemplates.agreement.save);
    const form =
      getDebugNode(dialogForm())?.injector.get(FormGroupDirective).form;
    if (!form) throw new Error('Missing agreement form');
    form.patchValue({
      series: 'PR',
      date: new Date(2026, 11, 31),
      counterpartyId: 'new',
      kind: 'individual',
      label: 'Anna',
    });
    expect(form.valid).toBeTrue();
    dialogForm().requestSubmit();
    expect(facade.save.state().status).toBe('saving');
    expect(allocate).toHaveBeenCalledTimes(1);
    allocation.error(new RpcError('23514', 'Rejected', '', ''));
    await fixture.whenStable();
    await clickAction(adminContractTemplates.agreement.correct);
    const dialog = dialogForm();
    expect(facade.save.state().status).toBe('idle');
    expect(form.valid).toBeTrue();
    loading.set(true);
    expect(facade.previewAccepted()).toBeTrue();
    dialog.requestSubmit();
    expect(facade.save.state().status).toBe('idle');
    expect(allocate).toHaveBeenCalledTimes(1);
    expect(saveAgreement).not.toHaveBeenCalled();
    expect(input.value).toBe('Anna');
  });

  it('blocks stale preview and save through a failed refresh, retaining the draft until a verified return', async () => {
    const input = await manualDraft();
    const facade = await acceptPreview();
    const pending = await refresh();
    expect(facade.previewAccepted()).toBeFalse();
    pending.error(new Error('offline'));
    await fixture.whenStable();
    expect(root.textContent).toContain(
      adminContractTemplates.familyContext.loadFailed,
    );
    expect(root.textContent).not.toContain(
      adminContractTemplates.agreement.save,
    );
    expect(
      input.closest('app-contract-values-form')?.hasAttribute('inert'),
    ).toBeTrue();
    expect(root.contains(input)).toBeTrue();
    expect(input.value).toBe('Anna');
    facade.saveAgreement(
      {
        contract_date: '2026-12-31',
        party_kind: 'individual',
        party_label: 'Anna',
        party_email: null,
        counterparty_id: null,
        staffing_realization_id: null,
      },
      'PR',
    );
    expect(start).not.toHaveBeenCalled();
    submitValues();
    expect(facade.preview()).toBeNull();
    facade.closePreview();
    expect(generate).toHaveBeenCalledTimes(1);
    expect(decision).not.toHaveBeenCalled();
    decision.and.returnValue(of(true));
    const retry = await refresh(common.actions.retry);
    expect(root.contains(input)).toBeTrue();
    expect(decision).not.toHaveBeenCalled();
    retry.next(list);
    retry.complete();
    await fixture.whenStable();
    expect(decision).toHaveBeenCalledTimes(1);
    expect(loadTemplate).toHaveBeenCalledTimes(2);
    expect(
      root.querySelector('app-contract-values-form')?.hasAttribute('inert'),
    ).toBeFalse();
  });

  for (const duringSave of [false, true]) {
    it(
      'keeps a rejected manual-to-linked draft blocked without prompting again ' +
        (duringSave ? 'after save unlock' : 'on refresh'),
      async () => {
        const input = await manualDraft();
        const facade = await acceptPreview();
        const discard = new Subject<boolean>();
        decision.and.returnValues(discard, NEVER);
        locked.set(duringSave);
        await fixture.whenStable();
        const pending = await refresh();
        pending.next({
          ...list,
          contexts: list.contexts.map((context, i) =>
            i ? context : { ...list.contexts[3], familyId: context.familyId },
          ),
        });
        pending.complete();
        await fixture.whenStable();
        if (duringSave) {
          expect(decision).not.toHaveBeenCalled();
          expect(facade.previewAccepted()).toBeTrue();
          locked.set(false);
          await fixture.whenStable();
        }
        expect(decision).toHaveBeenCalledTimes(1);
        expect(facade.previewAccepted()).toBeFalse();
        discard.next(false);
        discard.complete();
        await fixture.whenStable();
        expect(decision).toHaveBeenCalledTimes(1);
        expect(root.contains(input)).toBeTrue();
        expect(input.value).toBe('Anna');
        expect(
          input.closest('app-contract-values-form')?.hasAttribute('inert'),
        ).toBeTrue();
        submitValues();
        expect(facade.preview()).toBeNull();
        facade.closePreview();
        expect(loadTemplate).toHaveBeenCalledTimes(1);
        decision.and.returnValue(of(true));
        const retry = await refresh(common.actions.refresh);
        retry.next(list);
        retry.complete();
        await fixture.whenStable();
        expect(decision).toHaveBeenCalledTimes(2);
        expect(loadTemplate).toHaveBeenCalledTimes(2);
        expect(
          root.querySelector('app-contract-values-form')?.hasAttribute('inert'),
        ).toBeFalse();
      },
    );
  }

  it('guards a real reread of the same PDF and applies fresh form sections only after acceptance', async () => {
    const input = await manualDraft();
    const discard = new Subject<boolean>();
    decision.and.returnValue(discard);
    const pending = await refresh();
    getFormSections.and.returnValue(
      of({ sections: [{ startFieldId: 'client', title: 'Dane klienta' }] }),
    );
    pending.next(list);
    pending.complete();
    await fixture.whenStable();
    expect(decision).toHaveBeenCalledTimes(1);
    expect(input.value).toBe('Anna');
    expect(root.contains(input)).toBeTrue();
    expect(getFormSections).toHaveBeenCalledTimes(1);
    discard.next(true);
    discard.complete();
    await fixture.whenStable();
    expect(loadTemplate).toHaveBeenCalledTimes(2);
    expect(loadTemplate).toHaveBeenCalledWith(templates[0], 'generator');
    expect(getFormSections).toHaveBeenCalledTimes(2);
    expect(root.textContent).toContain('Dane klienta');
    expect(picker('family').field().value()).toBe(families[0].family_id);
  });

  it('uses the pinned history revision independently of family reads', async () => {
    const template = templates[1];
    const edit: ContractAgreementEdit = {
      document_id: id(50),
      template_id: template.template_id,
      counterparty_id: id(51),
      version_id: id(52),
      version_number: 1,
      template_revision: 1,
      template_sha256: template.pdf_sha256,
      configuration,
      contract_number: 'PR/1/2026',
      series: 'PR',
      contract_date: '2026-12-31',
      values: { client: 'Anna' },
      catalog_snapshot: null,
      party_kind: 'individual',
      party_label: 'Anna',
      party_email: null,
      staffing_realization_id: null,
    };
    readEdit.and.returnValue(of({ snapshot: snapshot(template), edit }));
    TestBed.inject(ContractPreparationFacade).openEdit(edit.document_id);
    await render();
    loading.set(true);
    await fixture.whenStable();
    expect(root.querySelector('p-select')).toBeNull();
    expect(root.textContent).toContain(edit.contract_number);
    expect(listFamilyContexts).not.toHaveBeenCalled();
    expect(getFormSections).toHaveBeenCalledWith(jasmine.anything(), {
      mode: 'edit',
      document_id: edit.document_id,
    });
    expect(loadTemplate).not.toHaveBeenCalled();
    await acceptPreview();
  });
});
