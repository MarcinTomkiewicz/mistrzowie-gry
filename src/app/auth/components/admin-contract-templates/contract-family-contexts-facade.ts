import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';

import {
  contractFamilyMode,
  matchesFamilySelection,
} from '../../../core/domain/client-contracts/contract-families';
import { getCatalogOrderEntries } from '../../../core/domain/commercial-catalog/catalog-draft';
import type { ContractFamily } from '../../../core/types/contract-template';
import type { ContractFamilyContextEdit } from '../../../core/types/contract-template-catalog-state';
import { EdgeFunctionError } from '../../../core/types/edge-function-error';
import { isEdgeMutationResultUncertain } from '../../../core/utils/edge-function-error-mapping';
import {
  setControlEnabled,
  setControlValue,
} from '../../../core/utils/form-controls';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { injectContractFamilyRead } from './contract-family-read';
import { contractAccessError } from './contract-section-errors';
import { ContractTemplatesFacade } from './contract-templates-facade';

@Injectable()
export class ContractFamilyContextsFacade {
  private readonly catalog = inject(ContractTemplatesFacade);
  private readonly i18n = createAdminContractTemplatesI18n();
  private readonly destroyRef = inject(DestroyRef);
  private readonly read = injectContractFamilyRead(
    () => this.i18n.familyContext().stale,
  );
  private readonly edit = signal<ContractFamilyContextEdit | null>(null);
  private readonly writeError = signal<string | null>(null);
  readonly snapshot = this.read.snapshot;
  readonly editing = this.edit.asReadonly();
  readonly readError = this.read.readError;
  readonly loading = this.read.loading;
  readonly canEdit = computed(
    () => this.catalog.canAct() && !!this.snapshot()?.published,
  );
  readonly review = computed(() => {
    const edit = this.edit();
    if (!edit) return null;
    if (this.writeError()) return this.writeError();
    const current = this.snapshot()?.contexts.get(edit.family.family_id);
    return current === edit.context &&
      this.catalog.hasFamilyInstance(edit.family)
      ? null
      : this.i18n.familyContext().stale;
  });

  readonly form = new FormGroup({
    categoryId: new FormControl<string | null>(null),
    productIds: new FormControl<string[]>([], { nonNullable: true }),
    allowCategoryOnly: new FormControl(false, { nonNullable: true }),
  });
  private readonly events = toSignal(this.form.events);
  readonly categories = computed(() => {
    const edit = this.edit();
    return edit
      ? getCatalogOrderEntries(edit.published, { kind: 'category' })
      : [];
  });
  readonly products = computed(() => {
    this.events();
    return this.productOptions();
  });
  readonly changed = computed(() => {
    this.events();
    const edit = this.edit();
    return (
      !!edit && !matchesFamilySelection(edit.context, this.form.getRawValue())
    );
  });
  readonly canSave = computed(() => {
    this.events();
    return (
      this.canEdit() && !this.review() && this.form.valid && this.changed()
    );
  });

  constructor() {
    this.form.setValidators(() => this.validate());
    effect(() => {
      if (this.review() && this.form.enabled)
        this.form.disable({ emitEvent: false });
    });
    this.form.controls.categoryId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        const { productIds, allowCategoryOnly } = this.form.controls;
        productIds.reset([], { emitEvent: false });
        allowCategoryOnly.reset(false, { emitEvent: false });
        this.syncControls();
      });
  }

  open(family: ContractFamily): void {
    const snapshot = this.snapshot();
    const context = snapshot?.contexts.get(family.family_id);
    if (
      !this.canEdit() ||
      !snapshot?.published ||
      snapshot.catalogRevision === null ||
      !context ||
      !this.catalog.hasFamilyInstance(family)
    )
      return;

    this.edit.set({
      family,
      context,
      published: snapshot.published,
      catalogRevision: snapshot.catalogRevision,
    });
    this.writeError.set(null);
    this.form.reset(
      {
        categoryId: context.categoryId,
        productIds: context.products.map(({ productId }) => productId),
        allowCategoryOnly: context.allowCategoryOnly,
      },
      { emitEvent: false },
    );
    this.syncControls();
    this.form.updateValueAndValidity();
  }

  close(): void {
    if (this.catalog.saving()) return;
    this.edit.set(null);
    this.writeError.set(null);
  }

  unlink(): void {
    setControlValue(this.form.controls.categoryId, null);
  }

  removeUnavailable(): void {
    const { productIds, allowCategoryOnly } = this.form.controls;
    const available = new Set(this.products().map(({ id }) => id));
    const retained = productIds.value.filter((id) => available.has(id));
    if (!retained.length) setControlValue(allowCategoryOnly, false);
    setControlValue(productIds, retained);
  }

  save(): void {
    const edit = this.edit();
    if (!edit || !this.canSave()) return;
    const { categoryId, allowCategoryOnly, productIds } =
      this.form.getRawValue();
    this.form.disable({ emitEvent: false });
    this.catalog
      .saveFamilyContext({
        family_id: edit.context.familyId,
        expected_revision: edit.context.revision,
        expected_catalog_revision: edit.catalogRevision,
        category_id: categoryId,
        allow_category_only: allowCategoryOnly,
        product_ids: [...productIds].sort(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.edit.set(null),
        error: (error: unknown) =>
          this.writeError.set(this.failureMessage(error)),
      });
  }

  private productOptions() {
    const edit = this.edit();
    const categoryId = this.form.controls.categoryId.value;
    return edit && categoryId
      ? getCatalogOrderEntries(edit.published, { kind: 'product', categoryId })
      : [];
  }

  private syncControls(): void {
    const { categoryId, productIds, allowCategoryOnly } = this.form.controls;
    setControlEnabled(categoryId, true);
    const available = this.categories().some(
      ({ id }) => id === categoryId.value,
    );
    setControlEnabled(productIds, available);
    setControlEnabled(allowCategoryOnly, available);
  }

  private validate() {
    const { categoryId, allowCategoryOnly, productIds } =
      this.form.getRawValue();
    if (
      categoryId !== null &&
      !this.categories().some(({ id }) => id === categoryId)
    )
      return { category: true };
    const products = new Set(this.productOptions().map(({ id }) => id));
    if (
      new Set(productIds).size !== productIds.length ||
      productIds.some((id) => !products.has(id))
    ) {
      return { products: true };
    }
    return contractFamilyMode(categoryId, allowCategoryOnly, productIds.length)
      ? null
      : { mode: true };
  }

  private failureMessage(error: unknown): string {
    const access = contractAccessError(error);
    if (access) return this.i18n.errors()[access];
    if (
      !(error instanceof EdgeFunctionError) ||
      isEdgeMutationResultUncertain(error)
    )
      return this.i18n.familyContext().unknown;
    if (error.status === 409) return this.i18n.familyContext().conflict;
    if (error.status === 404) return this.i18n.errors().notFound;
    return error.status === 400
      ? this.i18n.form().invalid
      : this.i18n.errors().changesNotSaved;
  }
}
