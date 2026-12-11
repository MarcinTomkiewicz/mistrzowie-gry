import { afterNextRender, Component, computed, DestroyRef, effect, inject, Injector, signal, viewChildren } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';

import type { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { ToggleSwitchModule } from 'primeng/toggleswitch';

import { ItemEditorActions } from '../../../common/item-editor-actions/item-editor-actions';
import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { STATUS_BADGE_CLASS } from '../../../core/configs/badge-class.config';
import { compareCatalogEntries, getCatalogOrderEntries } from '../../../core/domain/commercial-catalog/catalog-draft';
import { getCatalogSettlementPartyReferences } from '../../../core/domain/commercial-catalog/catalog-settlement-parties';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type {
  CatalogAddon, CatalogCategory, CatalogEntryChange, CatalogIssue, CatalogOrderScope, CatalogProduct,
} from '../../../core/types/commercial-catalog';
import { DocumentOperations } from '../../common/document-operations/document-operations';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { CommercialCatalogContext, type CatalogPreviewSelection } from './commercial-catalog-context';
import { CommercialCatalogEditor, type CatalogSelection } from './commercial-catalog-editor';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

type CatalogRow =
  | { kind: 'category'; entry: CatalogCategory; taxLabel: string }
  | { kind: 'product'; entry: CatalogProduct; categoryName: string }
  | { kind: 'addon'; entry: CatalogAddon; classificationLabel: string };
type CatalogCategoryOrProductRow = Exclude<CatalogRow, { kind: 'addon' }>;

@Component({
  selector: 'app-commercial-catalog-list',
  imports: [
    ReactiveFormsModule, ButtonModule, InputTextModule, SelectModule, TableModule, ToggleSwitchModule,
    LoadingOverlay, ResponsiveTableCell, DocumentOperations, ItemEditorActions,
    CommercialCatalogEditor, CommercialCatalogContext,
  ],
  templateUrl: './commercial-catalog-list.html',
})
export class CommercialCatalogList {
  private readonly facade = inject(CommercialCatalogFacade);
  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly moveActions = viewChildren(ItemEditorActions);

  protected readonly i18n = createCommercialCatalogI18n();
  private readonly routeKind: unknown = inject(ActivatedRoute).snapshot.data['kind'];
  protected readonly kind = this.routeKind === 'product' || this.routeKind === 'addon' ? this.routeKind : 'category';
  protected readonly state = this.facade.state;
  protected readonly version = this.facade.version;
  protected readonly document = this.facade.snapshot;
  protected readonly saving = this.facade.saving;
  protected readonly badgeClass = STATUS_BADGE_CLASS;
  protected readonly selection = signal<CatalogSelection | null>(null);
  protected readonly orderIssue = signal<CatalogIssue | null>(null);
  protected readonly preview = signal<CatalogPreviewSelection | null>(null);
  protected readonly first = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly trackRow = (_index: number, row: CatalogRow) => row.entry.id;
  protected readonly filterForm = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    category: new FormControl<string | null>(null),
    showArchived: new FormControl(false, { nonNullable: true }),
  });
  protected readonly filters = toSignal(
    this.filterForm.valueChanges.pipe(map(() => this.filterForm.getRawValue())),
    { initialValue: this.filterForm.getRawValue() },
  );
  protected readonly statusGender = this.kind === 'category' ? 'feminine' : 'masculine';
  protected readonly detailHeading = computed(() => {
    if (this.kind === 'product') return this.i18n.labels().category;
    return this.kind === 'addon' ? this.i18n.copy().addonType : this.i18n.copy().taxDisplay;
  });
  protected readonly categories = computed(() => [...(this.document()?.categories ?? [])].sort(compareCatalogEntries));
  protected readonly categoryOptions = computed(() => {
    const { showArchived } = this.filters();
    return this.categories().filter(({ data }) => !data.archived || showArchived)
      .map(({ id, data }) => ({ value: id, label: data.name }));
  });
  protected readonly canCreate = computed(() => this.version() === 'draft' && this.kind !== 'addon' &&
    (this.kind === 'category' || this.categories().some(({ data }) => !data.archived)));
  private readonly selectedCategory = computed(() =>
    this.categories().find(({ id }) => id === this.filters().category),
  );
  private readonly orderPositions = computed(() => {
    const positions = new Map<string, { index: number; count: number }>();
    const snapshot = this.document();
    if (!snapshot || this.version() !== 'draft' || this.kind === 'addon') return positions;

    const scopes: CatalogOrderScope[] = this.kind === 'category'
      ? [{ kind: 'category' }] : snapshot.categories.map(({ id }) => ({ kind: 'product', categoryId: id }));
    for (const scope of scopes) {
      const entries = getCatalogOrderEntries(snapshot, scope);
      entries.forEach(({ id }, index) => positions.set(id, { index, count: entries.length }));
    }
    return positions;
  });
  protected readonly hasEntries = computed(() => this.kind === 'category'
    ? this.categories().length > 0
    : !!this.document()?.items.some(({ kind }) => kind === this.kind));
  private readonly rows = computed<CatalogRow[]>(() => {
    const snapshot = this.document();
    if (!snapshot) return [];
    const copy = this.i18n.copy();
    if (this.kind === 'category') {
      return this.categories()
        .filter((entry) => this.matchesFilters(entry))
        .map((entry) => ({ kind: 'category', entry, taxLabel: copy.tax[entry.data.taxDisplayMode] }));
    }

    if (this.kind === 'addon') {
      return snapshot.items.filter((item) => item.kind === 'addon')
        .filter((entry) => this.matchesFilters(entry))
        .sort(compareCatalogEntries)
        .map((entry) => ({ kind: 'addon', entry, classificationLabel: copy.addonClassifications[entry.data.classification] }));
    }

    const productsByCategory = new Map<string, CatalogProduct[]>();
    for (const entry of snapshot.items) {
      if (entry.kind !== 'product' || !this.matchesFilters(entry)) continue;
      const products = productsByCategory.get(entry.categoryId);
      if (products) products.push(entry);
      else productsByCategory.set(entry.categoryId, [entry]);
    }

    return this.categories().flatMap(({ id, data }) => (productsByCategory.get(id) ?? [])
      .sort(compareCatalogEntries)
      .map((entry) => ({ kind: 'product', entry, categoryName: data.name })));
  });
  protected readonly rowVms = computed(() => this.rows().map((row) => ({
    ...row, position: this.orderPositions().get(row.entry.id), menu: this.rowActions(row),
  })));

  constructor() {
    this.filterForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.first.set(0);
    });
    this.facade.versionControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.filterForm.controls.category.reset();
    });
    effect(() => {
      const { status } = this.state();
      if (status === 'loading') {
        this.first.set(0);
        this.orderIssue.set(null);
      } else if (status === 'ready') {
        const { category } = this.filters();
        if (category !== null && !this.categoryOptions().some(({ value }) => value === category)) {
          this.filterForm.controls.category.reset();
        }
      }
    });
  }

  canDeactivate(): boolean {
    return !this.saving();
  }

  protected load(): void {
    this.first.set(0);
    this.facade.load();
  }

  protected edit(row?: CatalogRow): void {
    const state = this.state();
    if (state.status !== 'ready' || this.version() !== 'draft' || row?.entry.data.archived || this.saving()) return;
    const { draftRevision: revision, draft: { servicePresets } } = state.value;
    if (row?.kind === 'product') this.selection.set({ kind: row.kind, entry: row.entry, revision, servicePresets });
    else if (row?.kind === 'addon') this.selection.set({ kind: row.kind, entry: row.entry, revision, servicePresets });
    else if (row?.kind === 'category') this.selection.set({ kind: row.kind, entry: row.entry, revision });
    else if (this.canCreate() && this.kind === 'product') {
      const selected = this.selectedCategory();
      this.selection.set({
        kind: 'product', entry: null, revision, servicePresets,
        initialCategoryId: selected && !selected.data.archived ? selected.id : null,
      });
    } else if (this.canCreate()) {
      this.selection.set({ kind: 'category', entry: null, revision });
    }
  }

  protected onSaved(): void {
    const category = this.selection()?.kind === 'category';
    const copy = this.i18n.copy();
    this.selection.set(null);
    this.first.set(0);
    this.toast.success({ summary: category ? copy.categorySaved : copy.saved });
  }

  protected move(row: CatalogCategoryOrProductRow, offset: -1 | 1): void {
    const state = this.state();
    if (state.status !== 'ready' || this.version() !== 'draft' || this.saving()
      || this.orderIssue()?.kind === 'conflict') return;

    const scope: CatalogOrderScope = row.kind === 'category'
      ? { kind: 'category' } : { kind: 'product', categoryId: row.entry.categoryId };
    const ids = getCatalogOrderEntries(state.value.draft, scope).map(({ id }) => id);
    const { id } = row.entry;
    const index = ids.indexOf(id);
    const destination = index + offset;
    if (index < 0 || destination < 0 || destination >= ids.length) return;

    ids.splice(index, 1);
    ids.splice(destination, 0, id);
    this.orderIssue.set(null);
    this.facade.save(state.value.draftRevision, { kind: 'order', scope, ids }).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((issue) => {
      this.orderIssue.set(issue);
      if (issue) {
        const copy = this.i18n.copy();
        this.toast.danger({ summary: issue.kind === 'conflict' ? copy.orderConflict : copy.errors[issue.kind], detail: issue.detail });
        return;
      }

      const visibleIndex = this.rows().findIndex(({ entry }) => entry.id === id);
      if (visibleIndex >= 0) {
        const size = this.pageSize();
        this.first.set(Math.floor(visibleIndex / size) * size);
        afterNextRender(() => this.moveActions().find((action) => action.itemId() === id)?.focusMoveAction(offset),
          { injector: this.injector });
      }
    });
  }

  private archive(row: CatalogCategoryOrProductRow): void {
    const state = this.state();
    if (state.status !== 'ready' || this.version() !== 'draft' || row.entry.data.archived || this.saving()) return;

    const copy = this.i18n.copy();
    const actions = this.i18n.actions();
    const revision = state.value.draftRevision;
    const change: CatalogEntryChange = row.kind === 'category'
      ? { kind: 'category', entry: { ...row.entry, data: { ...row.entry.data, archived: true } } }
      : { kind: 'product', entry: { ...row.entry, data: { ...row.entry.data, archived: true } } };

    this.confirm.modalDecision({
      header: copy.archiveTitle,
      message: copy.archiveConfirm.replace('{{name}}', () => row.entry.data.name),
      acceptLabel: actions.archive,
      rejectLabel: actions.cancel,
      acceptSeverity: 'danger',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((accepted) => {
      if (!accepted || this.version() !== 'draft') return;

      this.facade.save(revision, change).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((issue) => {
        if (issue) this.toast.danger({ summary: copy.errors[issue.kind], detail: issue.detail });
        else {
          this.first.set(0);
          this.toast.success({ summary: this.i18n.values().archived });
        }
      });
    });
  }

  private openContext(row: CatalogRow): void {
    if (row.kind === 'addon') {
      const snapshot = this.document();
      if (!snapshot) return;
      const settlementParties = getCatalogSettlementPartyReferences(snapshot.settlementParties, row.entry.data.settlementPartyIds);
      this.preview.set({ kind: 'addon', entry: row.entry, version: this.version(), settlementParties, servicePresets: snapshot.servicePresets });
      return;
    }
    if (row.entry.data.archived) return;
    const request = {
      categoryId: row.kind === 'category' ? row.entry.id : row.entry.categoryId,
      productId: row.kind === 'product' ? row.entry.id : null,
      state: this.version(),
    };
    this.preview.set({ kind: 'context', request, name: row.entry.data.name });
  }

  private rowActions(row: CatalogRow): MenuItem[] {
    if (row.kind !== 'addon' && row.entry.data.archived) return [];
    const actions = this.i18n.actions();
    const preview = { label: actions.preview, icon: 'pi pi-horus', command: () => this.openContext(row) };
    if (row.entry.data.archived || this.version() === 'published') return [preview];
    const edit = { label: actions.edit, icon: 'pi pi-scroll-quill', command: () => this.edit(row) };
    if (row.kind === 'addon') return [edit, preview];
    return [
      edit, preview,
      { label: actions.archive, icon: 'pi pi-warehouse', command: () => this.archive(row) },
    ];
  }

  private matchesFilters(entry: CatalogCategory | CatalogProduct | CatalogAddon): boolean {
    const { category, showArchived, search } = this.filters();
    return (!entry.data.archived || showArchived) &&
      (this.kind !== 'product' || category === null || ('categoryId' in entry && category === entry.categoryId)) &&
      entry.data.name.toLocaleLowerCase('pl').includes(search.trim().toLocaleLowerCase('pl'));
  }
}
