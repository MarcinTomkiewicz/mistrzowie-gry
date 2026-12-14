import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';

import { catalogTariffs } from '../../domain/commercial-catalog/catalog-logistics';
import { createCommercialPageEditorForm } from '../../factories/commercial-page-editor-form.factory';
import { isCommercialCardsBlockEditorForm } from '../../factories/commercial-block-editor-form.mapper';
import { CommercialCatalogAdmin } from '../../services/commercial-catalog/commercial-catalog-admin';
import type {
  CatalogAddon, CatalogContext, CatalogResolvedAddon, CatalogResolvedProduct, CatalogState,
} from '../../types/commercial-catalog';
import type { CommercialReferenceForm } from '../../types/commercial-page-editor-form';
import { commercialReferencesValidator } from '../../validators/commercial-builder-editor.validator';

type Context = CatalogContext | 'loading' | 'error';
type PageItem = CatalogResolvedProduct | CatalogResolvedAddon | CatalogAddon;

@Injectable()
export class CommercialPageCatalog {
  private readonly admin = inject(CommercialCatalogAdmin);
  private readonly destroyRef = inject(DestroyRef);
  private readonly state = signal<CatalogState | null>(null);
  private readonly contexts = signal(new Map<string | null, Context>());
  private requests = new Subscription();
  private readonly stale = signal(false);
  readonly refreshing = signal(false);
  readonly categories = computed(() => this.state()?.draft.categories.filter(entry => !entry.data.archived) ?? []);
  readonly pending = computed(() => [...this.contexts().values()].includes('loading'));
  readonly failed = computed(() => this.stale() || [...this.contexts().values()].includes('error'));
  private readonly tariffs = computed(() => {
    const draft = this.state()?.draft;
    return draft ? catalogTariffs(draft)
      .filter(({ item, purpose }) => purpose === 'client_charge' && !item.data.archived &&
        item.data.addonPolicy.availability !== 'unavailable')
      .map(({ item }) => item) : [];
  });

  readonly form = createCommercialPageEditorForm();

  constructor() {
    const form = this.form;
    this.destroyRef.onDestroy(() => this.requests.unsubscribe());
    const category = form.controls.metadata.controls.categoryId;
    category.setValidators(() => this.categoryId && this.categoryValid ? null : { category: true });
    category.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.resetContexts());
    form.setValidators(commercialReferencesValidator(form, selection => this.valid(selection),
      (id, description) => this.validDescription(id, description)));
  }

  get categoryId() {
    return this.form.controls.metadata.controls.categoryId.value;
  }

  get products() {
    if (this.stale() || !this.categoryValid) return [];
    return this.state()?.draft.items.filter(item => item.kind === 'product')
      .filter(item => item.categoryId === this.categoryId && !item.data.archived) ?? [];
  }

  private get categoryValid() {
    return this.categoryId === null || this.categories().some(entry => entry.id === this.categoryId);
  }

  load() {
    return this.admin.get();
  }

  initialize(state: CatalogState): void {
    this.state.set(state);
    this.stale.set(false);
    this.form.controls.metadata.controls.categoryId.updateValueAndValidity({ emitEvent: false });
    this.resetContexts();
  }

  refresh(selection?: CommercialReferenceForm): void {
    if (this.refreshing()) return;
    this.refreshing.set(true);
    this.invalidate();
    this.load().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: state => {
        this.refreshing.set(false);
        this.initialize(state);
        if (selection) this.request(selection);
      },
      error: () => this.refreshing.set(false),
    });
  }

  private invalidate(): void {
    this.stale.set(true);
    this.clearContexts();
    this.form.updateValueAndValidity({ emitEvent: false });
  }

  private clearContexts(): void {
    this.requests.unsubscribe();
    this.requests = new Subscription();
    this.contexts.set(new Map());
  }

  private resetContexts(): void {
    this.clearContexts();
    this.ensure(null);
    const { catalogReferences, sections } = this.form.controls;
    for (const ref of catalogReferences.controls) this.request(ref.controls.selection);
    for (const section of sections.controls) {
      for (const block of section.controls.blocks.controls) {
        if (!isCommercialCardsBlockEditorForm(block)) continue;
        for (const card of block.controls.items.controls) {
          if (card.controls.catalog.value) this.request(card.controls.selection);
        }
      }
    }
    this.form.updateValueAndValidity({ emitEvent: false });
  }

  request(selection: CommercialReferenceForm): void {
    const { catalogId, contextProductId } = selection.getRawValue();
    this.ensure(contextProductId);
    if (!contextProductId && this.products.some(item => item.id === catalogId)) this.ensure(catalogId);
  }

  private ensure(productId: string | null): void {
    const categoryId = this.categoryId;
    const revision = this.state()?.draftRevision;
    if (this.stale() || revision === undefined || !categoryId || !this.categoryValid ||
        this.contexts().has(productId) || (productId && !this.products.some(item => item.id === productId))) return;

    const update = (context: Context) => {
      this.contexts.update(values => new Map(values).set(productId, context));
      this.form.updateValueAndValidity({ emitEvent: false });
    };
    update('loading');
    this.requests.add(this.admin.resolve({ categoryId, productId, state: 'draft' }).subscribe({
      next: result => {
        if (result.revision !== revision || result.state !== 'draft' || result.category.id !== categoryId ||
            (result.product?.id ?? null) !== productId) {
          this.invalidate();
          return;
        }
        update(result);
      },
      error: () => update('error'),
    }));
  }

  private context(productId: string | null) {
    const result = this.contexts().get(productId);
    return typeof result === 'object' ? result : null;
  }

  addons(productId: string | null): (CatalogResolvedAddon | CatalogAddon)[] {
    if (this.stale() || !this.categoryValid) return [];
    if (!this.categoryId) {
      return productId === null && this.form.controls.metadata.controls.categoryId.disabled ? this.tariffs() : [];
    }
    const context = this.context(productId);
    if (!context) return [];
    return [...context.addons, ...context.logistics.filter(item => item.logisticsPurpose === 'client_charge')]
      .filter(item => item.data.addonPolicy.availability !== 'unavailable');
  }

  item(selection: CommercialReferenceForm): PageItem | undefined {
    const { catalogId, contextProductId } = selection.getRawValue();
    if (!contextProductId && this.products.some(product => product.id === catalogId)) {
      return this.context(catalogId)?.product ?? undefined;
    }
    return this.addons(contextProductId).find(item => item.id === catalogId);
  }

  valid(selection: CommercialReferenceForm): boolean {
    const item = this.item(selection);
    if (!item) return false;
    const { priceVariantId, descriptionId } = selection.getRawValue();
    return (priceVariantId === null || item.data.prices.some(price => price.id === priceVariantId)) &&
      this.validDescription(selection, descriptionId);
  }

  descriptions(source: string | CommercialReferenceForm) {
    const selection = typeof source === 'string'
      ? this.form.controls.catalogReferences.controls.find(ref => ref.controls.id.value === source)?.controls.selection
      : source;
    return selection ? this.item(selection)?.data.descriptions.filter(entry => !entry.archived) ?? [] : [];
  }

  validDescription(source: string | CommercialReferenceForm, id: string | null): boolean {
    return id === null || this.descriptions(source).some(entry => entry.id === id);
  }
}
