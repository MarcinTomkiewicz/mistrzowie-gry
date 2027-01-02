import { getDebugNode, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroupDirective } from '@angular/forms';
import { FormField } from '@angular/forms/signals';
import { By } from '@angular/platform-browser';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { Select } from 'primeng/select';
import { NEVER, of, Subject, throwError } from 'rxjs';

import adminContractTemplates from '../../../../../public/assets/i18n/pl/adminContractTemplates.json';
import common from '../../../../../public/assets/i18n/pl/common.json';
import commercialPages from '../../../../../public/assets/i18n/pl/commercialPages.json';
import contractCatalog from '../../../../../public/assets/i18n/pl/contractCatalog.json';
import { createContractFamilySnapshot } from '../../../core/domain/client-contracts/contract-family-snapshot';
import {
  readFamilies,
  readTemplates,
} from '../../../core/reads/client-contracts/admin-contract-templates.contract';
import { contractCatalogContextReader } from '../../../core/reads/client-contracts/contract-catalog-context.contract';
import { readContractCatalogTerms } from '../../../core/reads/client-contracts/contract-catalog-terms.contract';
import { readFamilyContexts } from '../../../core/reads/client-contracts/contract-family-context.contract';
import { readCatalogState } from '../../../core/reads/commercial-catalog/commercial-catalog.contract';
import { AdminStaffingRealizationRead } from '../../../core/reads/staffing/admin-staffing-realization-read';
import { AdminContractAgreements } from '../../../core/services/admin-contract-templates/admin-contract-agreements';
import { AdminContractCatalog } from '../../../core/services/admin-contract-templates/admin-contract-catalog';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import { ContractPdfGenerator } from '../../../core/services/admin-contract-templates/contract-pdf-generator';
import { CommercialCatalogAdmin } from '../../../core/services/commercial-catalog/commercial-catalog-admin';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ContractAgreementEdit } from '../../../core/types/contract-agreement';
import type { ContractCatalogContext } from '../../../core/types/contract-catalog-context';
import type { ContractCatalogTerms } from '../../../core/types/contract-catalog-terms';
import type { ContractTemplate } from '../../../core/types/contract-template';
import type { ContractTemplateConfiguration } from '../../../core/types/contract-template-configuration';
import { EdgeFunctionError } from '../../../core/types/edge-function-error';
import { RpcError } from '../../../core/types/rpc-error';
import { ContractAgreementSave } from './contract-agreement-save';
import { ContractPreparation } from './contract-preparation';
import { ContractPreparationFacade } from './contract-preparation-facade';
import { ContractSectionsController } from './contract-sections-controller';
import { ContractTemplatesFacade } from './contract-templates-facade';
import { ContractTerms } from './contract-terms';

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
  function context(
    templateId: string,
    productId: string | null,
    mappings = list,
  ) {
    const index = templates.findIndex((row) => row.template_id === templateId);
    const template = templates[index];
    const familyContext = mappings.contexts[index];
    const category =
      published.categories.find(
        (entry) => entry.id === familyContext.categoryId,
      ) ?? null;
    const products = published.items
      .filter((item) =>
        familyContext.products.some(
          (entry) =>
            entry.status === 'available' && entry.productId === item.id,
        ),
      )
      .map((item) => ({
        ...item,
        resolvedPrices: item.data.prices,
        quantityOptions: item.data.prices.map((price) => ({
          priceVariantId: price.id,
          quantitySource: 'sessions',
          integerOnly: true,
        })),
        resolvedParameters: {
          duration: null,
          participants: null,
          meetings: null,
          facilitators: null,
        },
        settlementParties: [],
      }));
    return contractCatalogContextReader({
      template_id: templateId,
      product_id: productId,
    })(
      {
        templateId,
        templateStatus: template.status,
        templateRevision: 1,
        templateSha256: template.pdf_sha256,
        configurationFingerprint: '0'.repeat(32),
        familyId: familyContext.familyId,
        familyContext,
        productId,
        catalogRevision: mappings.catalogRevision,
        catalogFingerprint: '1'.repeat(32),
        constantsFingerprint: '2'.repeat(32),
        dependencyFingerprint: '3'.repeat(32),
        linked: category !== null,
        ready: true,
        selectionRequired: false,
        category,
        product: products.find((entry) => entry.id === productId) ?? null,
        products,
        addons: [],
        logistics: [],
        logisticsPolicies: [],
        constants: [],
      },
      'context',
    );
  }
  const getContext = jasmine.createSpy('getContext');
  const resolveTerms =
    jasmine.createSpy<AdminContractCatalog['resolveTerms']>('resolveTerms');
  const getConfiguration = jasmine
    .createSpy('getConfiguration')
    .and.callFake((templateId: string) => {
      const row = templates.find(
        (template) => template.template_id === templateId,
      );
      if (!row) throw new Error('Missing template');
      return of(snapshot(row).revision);
    });
  const configurationMd5 = '0'.repeat(32);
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
    getContext.calls.reset();
    resolveTerms.calls.reset();
    resolveTerms.and.returnValue(NEVER);
    getContext.and.callFake((templateId: string, productId: string | null) =>
      of(context(templateId, productId)),
    );
    getConfiguration.calls.reset();
    getFormSections.calls.reset();
    getFormSections.and.returnValue(of({ configurationMd5, sections: [] }));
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
            'commercialPages/pl': commercialPages,
            'contractCatalog/pl': contractCatalog,
            'adminContractTemplates/pl': adminContractTemplates,
          },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [
        ContractPreparationFacade,
        ContractSectionsController,
        {
          provide: AdminContractCatalog,
          useValue: { getContext, resolveTerms },
        },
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
            getConfiguration,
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
        { provide: UiToast, useValue: { danger: jasmine.createSpy('danger') } },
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
          (name.startsWith('terms-') ? name : 'contract-preparation-' + name),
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
    expect(getContext).not.toHaveBeenCalled();
    await choose('family', 'required');
    expect(getContext).toHaveBeenCalledOnceWith(
      templates[1].template_id,
      id(3),
    );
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
    expect(getContext).toHaveBeenCalledOnceWith(templates[2].template_id, null);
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
    expect(getContext).toHaveBeenCalledOnceWith(templates[0].template_id, null);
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
      of({
        configurationMd5,
        sections: [{ startFieldId: 'client', title: 'Dane klienta' }],
      }),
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

  it('cancels a superseded context and ignores its late response', async () => {
    const pending = new Subject<ContractCatalogContext>();
    getContext.and.returnValues(
      pending,
      of(context(templates[0].template_id, null)),
    );
    await render();
    await choose('family', 'required');
    expect(pending.observed).toBeTrue();
    expect(root.textContent).not.toContain('required.pdf');
    await choose('family', 'manual');
    expect(pending.observed).toBeFalse();
    pending.next(context(templates[1].template_id, id(3)));
    pending.complete();
    await fixture.whenStable();
    expect(root.textContent).toContain('manual.pdf');
    expect(root.textContent).not.toContain('required.pdf');
    expect(getContext).toHaveBeenCalledWith(templates[0].template_id, null);
  });

  it('blocks failed, stale and incomplete linked reads without falling back to manual, then retries', async () => {
    const valid = context(templates[1].template_id, id(3));
    const rejected = [
      throwError(() => new Error('offline')),
      of({ ...valid, templateStatus: 'staged' }),
      of({ ...valid, templateRevision: 2 }),
      of({ ...valid, templateSha256: 'b'.repeat(64) }),
      of({ ...valid, catalogRevision: 8 }),
      of({ ...valid, familyId: families[2].family_id }),
      of({ ...valid, familyContext: { ...valid.familyContext, revision: 2 } }),
      of({ ...valid, productId: id(4) }),
      of({ ...valid, selectionRequired: true }),
      of({ ...valid, ready: false }),
    ];
    getContext.and.returnValues(...rejected, of(valid));
    await render();
    await choose('family', 'required');
    for (let i = 0; i < rejected.length; i++) {
      expect(root.textContent).not.toContain('required.pdf');
      expect(root.querySelector('app-contract-values-form')).toBeNull();
      const retry = await refresh(common.actions.retry);
      retry.next(list);
      retry.complete();
      await fixture.whenStable();
    }
    expect(root.textContent).toContain('required.pdf');
    expect(getContext).toHaveBeenCalledTimes(rejected.length + 1);
    const loaded = TestBed.inject(ContractPreparationFacade).template();
    expect(loaded.status === 'linked' && loaded.context).toBe(valid);
    expect(generate).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
  });

  it('requires a ready manual context matching the configuration before exposing values', async () => {
    const valid = context(templates[0].template_id, null);
    getContext.and.returnValues(
      of({ ...valid, ready: false }),
      of({ ...valid, configurationFingerprint: 'f'.repeat(32) }),
      of(valid),
    );
    await render();
    await choose('family', 'manual');
    for (let i = 0; i < 2; i++) {
      expect(root.querySelector('app-contract-values-form')).toBeNull();
      const retry = await refresh(common.actions.retry);
      retry.next(list);
      retry.complete();
      await fixture.whenStable();
    }
    expect(root.querySelector('app-contract-values-form')).not.toBeNull();
  });

  it('checks the saved staged example before generation and never registers it', () => {
    const facade = TestBed.inject(ContractPreparationFacade);
    const template = templates[4];
    const example = snapshot(template);
    getFormSections.and.returnValue(
      of({
        templateId: template.template_id,
        pdfSha256: template.pdf_sha256,
        configurationRevision: 1,
        configurationMd5,
        sectionsRevision: 0,
        sourceConfigurationRevision: null,
        sourceConfigurationMd5: null,
        state: 'absent',
        sections: [],
        canEditSections: true,
      }),
    );
    TestBed.inject(ContractSectionsController)
      .load(example.revision)
      .subscribe();
    TestBed.tick();
    const submission = {
      values: { client: 'Anna' },
      render: { client: 'Anna' },
    };
    facade.generate(example, submission);
    expect(getContext).toHaveBeenCalledOnceWith(template.template_id, id(4));
    expect(generate).not.toHaveBeenCalled();
    const unlinked = {
      ...list,
      contexts: list.contexts.map((entry, i) =>
        i === 4 ? { ...list.contexts[0], familyId: entry.familyId } : entry,
      ),
    };
    listFamilyContexts.and.returnValue(of(unlinked));
    const pending = new Subject<ContractCatalogContext>();
    getContext.and.returnValue(pending);
    facade.generate(example, submission);
    expect(pending.observed).toBeTrue();
    loading.set(true);
    TestBed.tick();
    expect(pending.observed).toBeFalse();
    expect(facade.preview()).toBeNull();
    loading.set(false);
    TestBed.tick();
    getContext.and.returnValue(
      of(context(template.template_id, null, unlinked)),
    );
    facade.generate(example, submission);
    expect(getContext).toHaveBeenCalledWith(template.template_id, null);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(facade.preview()).not.toBeNull();
    expect(facade.template().status).toBe('idle');
    expect(start).not.toHaveBeenCalled();
  });

  it('requests category-only terms explicitly without inventing a product or facts', async () => {
    await render();
    await choose('family', 'category');
    expect(resolveTerms).not.toHaveBeenCalled();
    const form = root.querySelector<HTMLFormElement>('app-contract-terms form');
    if (!form) throw new Error('Missing category-only terms form');
    form.requestSubmit();
    await fixture.whenStable();
    expect(resolveTerms).toHaveBeenCalledOnceWith(id(23), {
      productId: null,
      dependencyFingerprint: '3'.repeat(32),
      lines: [],
      serviceFacts: {
        participants: null,
        facilitators: null,
        groupSizes: null,
      },
      includedPlacements: [],
      logisticsLines: [],
      logisticsPolicyId: null,
      mealDays: [],
    });
    expect(start).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
  });

  it('requires an explicit active base variant and guards the edited Signal Form including a rejected discard', async () => {
    await render();
    await choose('family', 'required');
    const form = root.querySelector<HTMLFormElement>('app-contract-terms form');
    if (!form) throw new Error('Missing product terms');
    form.requestSubmit();
    expect(resolveTerms).not.toHaveBeenCalled();
    const select = fixture.debugElement
      .query(By.css('app-contract-terms-line p-select'))
      .injector.get(Select);
    expect(select.$disabled()).toBeFalse();
    expect(select.options()?.length).toBe(1);
    expect(labels(select)?.[0]).toContain('Warsztat');
    select.onOptionSelect(new Event('click'), select.options()?.[0], false);
    await fixture.whenStable();
    const quantity = form.querySelector<HTMLInputElement>(
      '#terms-base-quantity',
    );
    if (!quantity) throw new Error('Missing quantity');
    const field = getDebugNode(quantity)?.injector.get(FormField).state;
    expect(field?.().value()).toBeNull();
    quantity.value = '3';
    quantity.dispatchEvent(new Event('input'));
    quantity.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(field?.().value()).toBe(3);
    expect(field?.().touched()).toBeTrue();
    expect(field?.().dirty()).toBeTrue();
    form.requestSubmit();
    await fixture.whenStable();
    expect(resolveTerms.calls.mostRecent().args[1].lines).toEqual([
      jasmine.objectContaining({
        itemId: id(3),
        quantitySource: 'sessions',
        quantity: 3,
        priceVariantId: id(30),
        billingPeriod: 'session',
        descriptionId: null,
      }),
    ]);
    locked.set(true);
    await fixture.whenStable();
    expect(quantity.disabled).toBeTrue();
    locked.set(false);
    await fixture.whenStable();
    decision.and.returnValue(of(false));
    await clickAction(common.actions.clear);
    expect(decision).toHaveBeenCalledTimes(1);
    expect(root.contains(quantity)).toBeTrue();
    expect(quantity.value).toBe('3');
    expect(quantity.disabled).toBeFalse();
    await clickAction(common.actions.edit);
    expect(form.contains(quantity)).toBeFalse();
    const cleared = fixture.debugElement
      .query(By.css('app-contract-terms-line p-select'))
      .injector.get(FormField).state;
    expect(cleared().value()).toBeNull();
    expect(cleared().touched()).toBeFalse();
    expect(cleared().dirty()).toBeFalse();
    expect(
      fixture.debugElement
        .query(By.directive(ContractTerms))
        .injector.get(ContractTerms)
        .dirty(),
    ).toBeTrue();
    form.requestSubmit();
    expect(resolveTerms).toHaveBeenCalledTimes(1);
    expect(generate).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
  });

  describe('Catalog rows in a confirmed group', () => {
    let linked: ContractCatalogContext;
    let revision: ReturnType<typeof snapshot>['revision'];
    beforeEach(() => {
      revision = snapshot(templates[3]).revision;
      revision.configuration.groups = [
        { id: 'extras', label: 'Pakiety', minRows: 0, maxRows: 1 },
      ];
      revision.configuration.fields.push({
        ...configuration.fields[1],
        id: 'extra',
        kind: 'select',
        groupId: 'extras',
      });
      revision.configuration.catalogBindings = [
        { fieldId: 'extra', source: 'addonId' },
      ];
      TestBed.overrideProvider(AdminContractTemplates, {
        useValue: {
          listFamilyContexts,
          getFormSections,
          getConfiguration: () => of(revision),
        },
      });
      linked = context(id(23), null);
      const product = context(id(21), id(3)).product;
      if (!product) throw new Error('Missing published item');
      linked.addons.push({
        id: id(60),
        kind: 'addon',
        categoryRuleId: null,
        productRuleId: null,
        resolvedPrices: product.resolvedPrices,
        resolvedParameters: product.resolvedParameters,
        settlementParties: [],
        data: {
          ...product.data,
          name: 'Materiały',
          classification: 'addon',
          addonPolicy: {
            availability: 'paid',
            quantitySource: 'one',
            includedQuantity: null,
            defaultSelected: true,
          },
        },
      });
      getContext.and.returnValue(of(linked));
    });

    it('adds and removes a paid variant in the configured group, with no default despite the policy', async () => {
      await render();
      await choose('family', 'category');
      await clickAction(common.actions.addItem);
      const select = fixture.debugElement
        .query(By.css('app-contract-terms-line p-select'))
        .injector.get(Select);
      expect(labels(select)?.[0]).toContain('Materiały');
      const form = root.querySelector<HTMLFormElement>(
        'app-contract-terms form',
      );
      if (!form) throw new Error('Missing paid terms');
      form.requestSubmit();
      expect(resolveTerms).not.toHaveBeenCalled();
      select.onOptionSelect(new Event('click'), select.options()?.[0], false);
      await fixture.whenStable();
      form.requestSubmit();
      await fixture.whenStable();
      const line = resolveTerms.calls.mostRecent().args[1].lines[0];
      expect(line).toEqual(
        jasmine.objectContaining({
          groupId: 'extras',
          rowId: jasmine.any(String),
          itemId: id(60),
          priceVariantId: id(30),
          quantity: 1,
          quantitySource: 'one',
        }),
      );
      await clickAction(common.actions.removeItem);
      form.requestSubmit();
      expect(resolveTerms.calls.mostRecent().args[1].lines).toEqual([]);
    });

    it('blocks an unmet catalog minimum even without paid choices but leaves mixed manual rows to final values', async () => {
      revision.configuration.groups = [
        { id: 'extras', label: 'Pakiety', minRows: 1, maxRows: 1 },
      ];
      linked.addons = [];
      await render();
      await choose('family', 'category');
      const form = root.querySelector<HTMLFormElement>(
        'app-contract-terms form',
      );
      if (!form) throw new Error('Missing terms');
      expect(form.textContent).toContain(
        adminContractTemplates.preparation.groupErrors['row-count'],
      );
      form.requestSubmit();
      expect(resolveTerms).not.toHaveBeenCalled();
      await clickAction(common.actions.clear);
      revision.configuration.fields[2].required = false;
      await choose('family', 'category');
      await clickAction(contractCatalog.terms.resolve);
      expect(resolveTerms.calls.mostRecent().args[1].lines).toEqual([]);
    });

    const singleUnit = {
      descriptionText: null,
      settlement: null,
      amountBasis: 'unit',
      quantity: 1,
      isClientProvided: false,
      includedMaxUnits: null,
      includedWorkMinutes: null,
      promotionKind: 'none',
      promotionScope: 'none',
      promotionValue: 0,
      promotionMonths: null,
      discountAmount: null,
      durationMinutes: null,
      meetingCount: null,
      frequencyCount: null,
      frequencyInterval: null,
      frequencyUnit: null,
      cooperationMode: null,
      cooperationCount: null,
      cooperationUnit: null,
      participantsMin: null,
      participantsMax: null,
      facilitatorsMin: null,
      facilitatorsMax: null,
    };

    it('keeps transport provided by the client unpriced and ungrouped without addon bindings', async () => {
      revision.configuration = structuredClone(configuration);
      const item = linked.addons[0];
      linked.addons = [];
      linked.logistics.push({
        ...item,
        categoryRuleId: null,
        productRuleId: null,
        logisticsPurpose: 'client_charge',
        resolvedPrices: [],
        data: {
          ...item.data,
          classification: 'logistics',
          name: 'Transport',
          prices: [],
          addonPolicy: {
            availability: 'client_provided',
            quantitySource: 'vehicle_kilometers',
            defaultSelected: false,
            includedQuantity: null,
          },
        },
      });
      await render();
      await choose('family', 'category');
      expect(root.textContent).toContain(commercialPages.pricing.logistics);
      await clickAction(common.actions.addItem);
      await choose(
        'terms-logistics-0-variant',
        'Transport - ' + common.commercial.addonAvailability.client_provided,
      );
      await choose('terms-logistics-0-period', common.values.oneTime);
      const quantity = root.querySelector<HTMLInputElement>(
        '#terms-logistics-0-quantity',
      );
      if (!quantity) throw new Error('Missing distance');
      quantity.value = '15.5';
      quantity.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      expect(root.textContent).not.toContain(contractCatalog.terms.agreed);
      await clickAction(contractCatalog.terms.resolve);
      const request = resolveTerms.calls.mostRecent().args[1];
      expect(request.lines).toEqual([]);
      expect(request.logisticsLines).toEqual([
        jasmine.objectContaining({
          itemId: item.id,
          quantitySource: 'vehicle_kilometers',
          quantity: 15.5,
          groupId: null,
          rowId: null,
          priceVariantId: null,
          agreedAmount: null,
          promotion: null,
          billingPeriod: 'one_time',
        }),
      ]);
      await clickAction(common.actions.removeItem);
      await clickAction(contractCatalog.terms.resolve);
      expect(resolveTerms.calls.mostRecent().args[1].logisticsLines).toEqual(
        [],
      );
    });

    it('requires explicit meal facts and re-resolves the same person and row after travel time changes', async () => {
      const item = linked.addons[0];
      linked.addons = [];
      const daily = {
        id: id(75),
        label: 'Pełna doba',
        primary: true,
        status: 'active',
        chargeMode: 'selected',
        billingPeriod: 'day',
        quantityRange: null,
        parameters: {},
        price: {
          type: 'fixed',
          amount: 120,
          unit: 'day',
          currency: 'PLN',
          note: null,
        },
      } as const;
      const tariff = {
        ...item,
        categoryRuleId: null,
        productRuleId: null,
        logisticsPurpose: 'client_charge' as const,
        resolvedPrices: [daily],
        data: {
          ...item.data,
          name: 'Dieta',
          classification: 'logistics' as const,
          prices: [daily],
          addonPolicy: {
            availability: 'paid' as const,
            quantitySource: 'person_days' as const,
            defaultSelected: false,
            includedQuantity: null,
          },
        },
      };
      const band = {
        minMinutes: 1,
        maxMinutes: null,
        itemId: tariff.id,
        priceVariantId: daily.id,
      };
      const policy = {
        id: id(76),
        data: {
          name: 'Wyjazd',
          purpose: 'client_charge' as const,
          archived: false as const,
          position: 0,
          mealBands: [band],
          mealDeductions: { breakfast: 25, lunch: 50, dinner: 25 },
        },
      };
      linked.logistics.push(tariff);
      linked.logisticsPolicies.push(policy);
      await render();
      await choose('family', 'category');
      const view = fixture.debugElement
        .query(By.directive(ContractTerms))
        .injector.get(ContractTerms);
      const form = root.querySelector<HTMLFormElement>(
        'app-contract-terms form',
      );
      if (!form) throw new Error('Missing meal terms');
      await clickAction(contractCatalog.terms.addPerson);
      const { field, select } = picker('terms-policy');
      expect(field().value()).toBeNull();
      expect(field().invalid()).toBeTrue();
      expect(picker('terms-meal-0-breakfast').field().value()).toBeNull();
      await choose('terms-policy', 'Wyjazd');
      await choose('terms-meal-0-group', 'Pakiety');
      await choose('terms-meal-0-breakfast', common.values.yes);
      await choose('terms-meal-0-lunch', common.values.no);
      const date = form.querySelector<HTMLInputElement>('#terms-meal-0-date');
      const minutes = form.querySelector<HTMLInputElement>(
        '#terms-meal-0-minutes',
      );
      if (!date || !minutes) throw new Error('Missing day inputs');
      date.value = '2028-02-29';
      date.dispatchEvent(new Event('input'));
      minutes.value = '480';
      minutes.dispatchEvent(new Event('input'));
      minutes.dispatchEvent(new Event('blur'));
      await fixture.whenStable();
      form.requestSubmit();
      expect(resolveTerms).not.toHaveBeenCalled();
      await choose('terms-meal-0-dinner', common.values.no);
      expect(field().dirty()).toBeTrue();
      expect(field().touched()).toBeTrue();
      locked.set(true);
      await fixture.whenStable();
      expect(select.$disabled()).toBeTrue();
      expect(minutes.disabled).toBeTrue();
      locked.set(false);
      await fixture.whenStable();
      const pending = new Subject<ContractCatalogTerms>();
      resolveTerms.and.returnValue(pending);
      await clickAction(contractCatalog.terms.resolve);
      const request = resolveTerms.calls.mostRecent().args[1];
      const facts = {
        travelMinutes: 480,
        breakfastProvided: true,
        lunchProvided: false,
        dinnerProvided: false,
      };
      expect(request.logisticsPolicyId).toBe(policy.id);
      expect(request.logisticsLines).toEqual([]);
      expect(request.lines).toEqual([]);
      expect(request.mealDays).toEqual([
        {
          ...facts,
          groupId: 'extras',
          rowId: jasmine.any(String),
          descriptionId: null,
          personKey: jasmine.any(String),
          serviceDate: '2028-02-29',
        },
      ]);
      const { personKey, serviceDate, rowId, groupId, descriptionId } =
        request.mealDays[0];
      const result = readContractCatalogTerms(
        {
          ...terms,
          snapshot: {
            ...terms.snapshot,
            serviceFacts: request.serviceFacts,
            logisticsPolicyId: policy.id,
            prefill: { extras: [{ id: rowId, values: { extra: tariff.id } }] },
            lines: [
              {
                itemId: tariff.id,
                kind: 'addon',
                groupId,
                rowId,
                descriptionId,
                sourceDefinition: tariff,
                selectedDescription: null,
                effectiveParameters: tariff.resolvedParameters,
                selectedVariant: daily,
                quantityTiers: [],
                agreedAmount: null,
                agreementReason: null,
                percentage: null,
                percentageBasisAmount: null,
                promotion: null,
                mealAllowance: {
                  policy,
                  band,
                  selectedVariant: daily,
                  facts,
                  rate: 120,
                  deductionPercent: 25,
                  deductionAmount: 30,
                  payableAmount: 90,
                  personKey,
                  serviceDate,
                },
                values: {
                  ...singleUnit,
                  itemName: tariff.data.name,
                  priceVariantId: daily.id,
                  priceType: 'fixed',
                  priceUnit: 'day',
                  billingPeriod: 'day',
                  chargeMode: 'selected',
                  quantitySource: 'person_days',
                  availability: 'paid',
                  isIncluded: false,
                  includedMultiplier: null,
                  includedDiscountPercent: 0,
                  catalogAmount: 120,
                  referenceAmount: 120,
                  referenceTotal: 120,
                  baseAmount: 90,
                  amountAfterPromotion: 90,
                  totalBeforePromotion: 90,
                  totalAfterPromotion: 90,
                  discountMode: 'none',
                  discountPercent: null,
                  logisticsPolicyName: policy.data.name,
                  travelMinutes: 480,
                  mealDeductionPercent: 25,
                  mealDeductionAmount: 30,
                },
              },
            ],
          },
        },
        'terms',
      );
      pending.next(result);
      pending.complete();
      await fixture.whenStable();
      const translations = TestBed.inject(TranslocoService);
      const labels = commercialPages.pricing.mealAllowance;
      const key = 'commercialPages.pricing.mealAllowance.provided.breakfast';
      translations.setTranslationKey(key, '  ');
      await fixture.whenStable();
      const termsView = root.querySelector('app-contract-terms');
      expect(
        termsView?.querySelector('[role="status"]')?.textContent,
      ).toContain(common.status.loading);
      expect(termsView?.querySelector('button')).toBeNull();
      expect(view.confirmed()).toBeNull();
      translations.setTranslationKey(key, labels.provided.breakfast);
      await fixture.whenStable();
      await clickAction(common.actions.confirm);
      expect(view.confirmed()?.terms).toBe(result);
      const summary = root
        .querySelector('app-contract-terms-summary')
        ?.textContent?.replace(/\s+/gu, ' ');
      for (const value of [
        commercialPages.pricing.logistics,
        common.commercial.fields.logisticsPolicyName + ': ' + policy.data.name,
        daily.label,
        contractCatalog.terms.mealPerson + ' 1 - ' + serviceDate,
        common.commercial.fields.travelMinutes + ': 480',
        labels.band +
          ': ' +
          common.labels.from +
          ' 1 ' +
          common.durationUnit.minutesShort,
        labels.rate + ': 120',
        labels.provided.breakfast + ': ' + common.values.yes,
        labels.provided.lunch + ': ' + common.values.no,
        labels.provided.dinner + ': ' + common.values.no,
        labels.deduction + ': 25% (30',
        labels.payable.client_charge + ': 90',
      ]) {
        expect(summary).toContain(value);
      }
      const restored = root.querySelector<HTMLInputElement>(
        '#terms-meal-0-minutes',
      );
      if (!restored)
        throw new Error('Missing meal facts after labels returned');
      expect(restored.value).toBe('480');
      restored.value = '481';
      restored.dispatchEvent(new Event('input'));
      expect(view.confirmed()).toBeNull();
      await fixture.whenStable();
      expect(resolveTerms).toHaveBeenCalledTimes(1);
      resolveTerms.and.returnValue(NEVER);
      await clickAction(contractCatalog.terms.resolve);
      expect(resolveTerms.calls.mostRecent().args[1].mealDays).toEqual([
        { ...request.mealDays[0], travelMinutes: 481 },
      ]);
      await clickAction(common.actions.removeItem);
      await clickAction(contractCatalog.terms.resolve);
      expect(resolveTerms.calls.mostRecent().args[1].mealDays).toEqual([]);
      expect(
        resolveTerms.calls.mostRecent().args[1].logisticsPolicyId,
      ).toBeNull();
      expect(generate).not.toHaveBeenCalled();
      expect(start).not.toHaveBeenCalled();
    });

    it('keeps the included row through retry and description changes, invalidating the confirmed snapshot', async () => {
      const item = linked.addons[0];
      item.data.classification = 'standard';
      item.data.prices = [];
      item.resolvedPrices = [];
      item.data.descriptions = [false, true].map((archived, index) => ({
        id: id(70 + index),
        name: archived ? 'Archiwum' : 'Opis',
        archived,
        definitionId: null,
        content: {
          sections: [{ blocks: [{ type: 'paragraph', text: 'Materiały' }] }],
        },
      }));
      item.data.addonPolicy = {
        availability: 'included',
        defaultSelected: false,
        quantitySource: 'one',
        includedQuantity: {
          multiplier: 1,
          maxUnits: null,
          priceVariantId: null,
          billingPeriod: 'month',
        },
      };
      const failure = throwError(
        () => new EdgeFunctionError(409, 'CONFLICT', 'Conflict', {}, null),
      );
      resolveTerms.and.returnValue(failure);
      await render();
      await choose('family', 'category');
      const view = fixture.debugElement
        .query(By.directive(ContractTerms))
        .injector.get(ContractTerms);
      const form = root.querySelector<HTMLFormElement>(
        'app-contract-terms form',
      );
      if (!form) throw new Error('Missing included terms');
      const [group, description] = fixture.debugElement.queryAll(
        By.css('app-contract-terms p-select'),
      );
      const selector = group.injector.get(Select);
      const field = group.injector.get(FormField).state;
      const descriptions = description.injector.get(Select);
      expect(field().value()).toBeNull();
      expect(field().invalid()).toBeTrue();
      expect(form.textContent).toContain(contractCatalog.terms.placement);
      form.requestSubmit();
      expect(resolveTerms).not.toHaveBeenCalled();
      selector.onOptionSelect(
        new Event('click'),
        selector.options()?.[0],
        false,
      );
      selector.onInputBlur(new Event('blur'));
      await fixture.whenStable();
      expect(field().touched()).toBeTrue();
      expect(view.dirty()).toBeTrue();
      expect(field().value()).toBe('extras');
      expect(labels(descriptions)).toEqual(['Opis']);
      await clickAction(contractCatalog.terms.resolve);
      const request = resolveTerms.calls.mostRecent().args[1];
      const [placement] = request.includedPlacements;
      expect(request.lines).toEqual([]);
      expect(request.logisticsLines).toEqual([]);
      expect(placement).toEqual({
        itemId: item.id,
        groupId: 'extras',
        rowId: jasmine.any(String),
        descriptionId: null,
      });
      const resolved = readContractCatalogTerms(
        {
          ...terms,
          snapshot: {
            ...terms.snapshot,
            serviceFacts: request.serviceFacts,
            prefill: {
              extras: [{ id: placement.rowId, values: { extra: item.id } }],
            },
            includedEntitlements: [
              {
                addonId: item.id,
                name: item.data.name,
                policy: item.data.addonPolicy,
                categoryRuleId: null,
                productRuleId: null,
                quantity: 1,
                referenceTotal: null,
                payableTotal: 0,
                includedWorkMinutes: null,
                priceVariant: null,
                unitDurationMinutes: null,
              },
            ],
            lines: [
              {
                ...placement,
                kind: 'addon',
                sourceDefinition: item,
                selectedDescription: null,
                effectiveParameters: item.resolvedParameters,
                selectedVariant: null,
                quantityTiers: [],
                agreedAmount: null,
                agreementReason: null,
                percentage: null,
                percentageBasisAmount: null,
                promotion: null,
                values: {
                  ...singleUnit,
                  itemName: item.data.name,
                  priceVariantId: null,
                  priceType: null,
                  priceUnit: null,
                  billingPeriod: 'month',
                  chargeMode: 'unpriced',
                  quantitySource: 'one',
                  availability: 'included',
                  isIncluded: true,
                  includedMultiplier: 1,
                  includedDiscountPercent: 100,
                  catalogAmount: null,
                  referenceAmount: null,
                  referenceTotal: null,
                  baseAmount: 0,
                  amountAfterPromotion: 0,
                  totalBeforePromotion: 0,
                  totalAfterPromotion: 0,
                  discountMode: 'percent',
                  discountPercent: 100,
                },
              },
            ],
          },
        },
        'terms',
      );
      resolveTerms.and.returnValue(of(resolved));
      await clickAction(common.actions.retry);
      expect(resolveTerms.calls.mostRecent().args[1]).toBe(request);
      await clickAction(common.actions.confirm);
      expect(view.confirmed()?.terms).toBe(resolved);
      const summary = form
        .querySelector('app-contract-terms-summary')
        ?.textContent?.replace(/\s+/gu, ' ');
      expect(summary).toContain(item.data.name);
      expect(summary).toContain(
        contractCatalog.sources.referenceTotal +
          ': ' +
          common.values.unspecified,
      );
      expect(summary).toContain(contractCatalog.terms.includedPayable + ': 0');
      expect(summary).toContain('100%');
      expect(summary).not.toContain(contractCatalog.sources.promotionValue);
      descriptions.onOptionSelect(
        new Event('click'),
        descriptions.options()?.[0],
        false,
      );
      expect(view.confirmed()).toBeNull();
      await fixture.whenStable();
      expect(form.querySelector('app-contract-terms-summary')).toBeNull();
      expect(resolveTerms).toHaveBeenCalledTimes(2);
      resolveTerms.and.returnValue(NEVER);
      await clickAction(contractCatalog.terms.resolve);
      expect(
        resolveTerms.calls.mostRecent().args[1].includedPlacements,
      ).toEqual([{ ...placement, descriptionId: id(70) }]);
      expect(placement.descriptionId).toBeNull();
      descriptions.clear();
      await fixture.whenStable();
      await clickAction(contractCatalog.terms.resolve);
      expect(
        resolveTerms.calls.mostRecent().args[1].includedPlacements,
      ).toEqual([placement]);
      locked.set(true);
      await fixture.whenStable();
      expect(selector.$disabled()).toBeTrue();
      expect(descriptions.$disabled()).toBeTrue();
      expect(generate).not.toHaveBeenCalled();
      expect(start).not.toHaveBeenCalled();
    });
  });

  const terms: ContractCatalogTerms = {
    fingerprint: 'c'.repeat(32),
    snapshot: {
      templateId: id(23),
      templateRevision: 1,
      templateSha256: 'a'.repeat(64),
      familyId: id(13),
      familyRevision: 1,
      categoryId: id(2),
      categoryName: 'Szkoła',
      taxDisplayMode: 'gross',
      catalogRevision: 7,
      catalogFingerprint: '1'.repeat(32),
      constantsFingerprint: '2'.repeat(32),
      dependencyFingerprint: '3'.repeat(32),
      constants: [],
      productId: null,
      serviceFacts: { participants: 4, facilitators: null, groupSizes: null },
      includedEntitlements: [],
      logisticsPolicyId: null,
      lines: [],
      prefill: {},
    },
  };
  for (const [status, code, message, expected] of [
    [
      409,
      'CONFLICT',
      'Request conflicts with the current state.',
      contractCatalog.terms.failed,
    ],
    [
      404,
      'NOT_FOUND',
      'Resource was not found.',
      contractCatalog.terms.unavailable,
    ],
  ] as const) {
    it(`keeps the draft editable after ${code} and refreshes only after consent`, async () => {
      const failure = throwError(
        () => new EdgeFunctionError(status, code, message, {}, null),
      );
      resolveTerms.and.returnValues(failure, failure, of(terms), failure);
      await render();
      await choose('family', 'category');
      const view = fixture.debugElement
        .query(By.directive(ContractTerms))
        .injector.get(ContractTerms);
      const input = root.querySelector<HTMLInputElement>('#terms-participants');
      if (!input) throw new Error('Missing participants');
      refreshCatalog.calls.reset();
      input.value = '3';
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      await clickAction(contractCatalog.terms.resolve);
      expect(root.textContent).toContain(expected);
      expect(root.textContent).not.toContain(
        common.errors.concurrentModification,
      );
      expect(resolveTerms).toHaveBeenCalledTimes(1);
      expect(view.confirmed()).toBeNull();
      expect(decision).not.toHaveBeenCalled();
      expect(refreshCatalog).not.toHaveBeenCalled();

      decision.and.returnValue(of(false));
      await clickAction(common.actions.refresh);
      expect(decision).toHaveBeenCalledTimes(1);
      expect(refreshCatalog).not.toHaveBeenCalled();
      expect(root.contains(input)).toBeTrue();
      expect(input.value).toBe('3');
      expect(input.disabled).toBeFalse();
      expect(input.closest('form')?.inert).toBeFalse();
      await clickAction(common.actions.retry);
      expect(resolveTerms).toHaveBeenCalledTimes(2);
      input.value = '4';
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      expect(resolveTerms).toHaveBeenCalledTimes(2);
      await clickAction(contractCatalog.terms.resolve);
      expect(
        resolveTerms.calls.mostRecent().args[1].serviceFacts.participants,
      ).toBe(4);
      await clickAction(common.actions.confirm);
      expect(view.confirmed()?.terms).toBe(terms);

      input.value = '5';
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      await clickAction(contractCatalog.terms.resolve);
      expect(root.textContent).toContain(expected);
      expect(view.confirmed()).toBeNull();
      expect(root.textContent).not.toContain(contractCatalog.terms.confirmed);
      decision.and.returnValue(of(true));
      refreshCatalog.and.callFake(() => loading.set(true));
      await clickAction(common.actions.refresh);
      expect(decision).toHaveBeenCalledTimes(2);
      expect(refreshCatalog).toHaveBeenCalledTimes(1);
      expect(resolveTerms).toHaveBeenCalledTimes(4);
      expect(root.contains(input)).toBeFalse();
    });
  }

  it('cancels stale terms, retries only explicitly and invalidates the exact confirmed pair synchronously', async () => {
    const pending = new Subject<ContractCatalogTerms>();
    resolveTerms.and.returnValues(
      pending,
      throwError(() => new Error('offline')),
      of(terms),
    );
    await render();
    await choose('family', 'category');
    const view = fixture.debugElement
      .query(By.directive(ContractTerms))
      .injector.get(ContractTerms);
    const input = root.querySelector<HTMLInputElement>('#terms-participants');
    if (!input) throw new Error('Missing participants');
    await clickAction(contractCatalog.terms.resolve);
    expect(pending.observed).toBeTrue();
    input.value = '4';
    input.dispatchEvent(new Event('input'));
    pending.next(terms);
    await fixture.whenStable();
    expect(pending.observed).toBeFalse();
    expect(resolveTerms).toHaveBeenCalledTimes(1);
    expect(root.textContent).not.toContain(contractCatalog.terms.confirmed);
    await clickAction(contractCatalog.terms.resolve);
    expect(root.textContent).toContain(contractCatalog.terms.failed);
    expect(resolveTerms).toHaveBeenCalledTimes(2);
    await clickAction(common.actions.retry);
    expect(view.confirmed()).toBeNull();
    await clickAction(common.actions.confirm);
    const confirmed = view.confirmed();
    expect(confirmed?.request).toBe(resolveTerms.calls.mostRecent().args[1]);
    expect(confirmed?.terms).toBe(terms);
    expect(confirmed?.request.serviceFacts).toEqual(
      terms.snapshot.serviceFacts,
    );
    expect(generate).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
    input.value = '';
    input.dispatchEvent(new Event('input'));
    expect(view.confirmed()).toBeNull();
    await fixture.whenStable();
    expect(resolveTerms).toHaveBeenCalledTimes(3);
    expect(root.textContent).not.toContain(contractCatalog.terms.confirmed);

    resolveTerms.and.returnValue(of(terms));
    input.value = '4';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    await clickAction(contractCatalog.terms.resolve);
    await clickAction(common.actions.confirm);
    expect(view.confirmed()?.terms).toBe(terms);
    loading.set(true);
    expect(view.confirmed()).toBeNull();
    await fixture.whenStable();
    expect(input.closest('form')?.inert).toBeTrue();
    decision.and.returnValue(of(false));
    loading.set(false);
    await fixture.whenStable();
    expect(decision).toHaveBeenCalledTimes(1);
    expect(root.contains(input)).toBeTrue();
    expect(input.value).toBe('4');
    expect(resolveTerms).toHaveBeenCalledTimes(4);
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
    expect(getContext).not.toHaveBeenCalled();
    expect(getFormSections).toHaveBeenCalledWith(jasmine.anything(), {
      mode: 'edit',
      document_id: edit.document_id,
    });
    expect(loadTemplate).not.toHaveBeenCalled();
    await acceptPreview();
  });
});
