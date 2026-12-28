import { Component, inject, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

import type { CommercialPagePublicationIssueIndex } from '../../../../core/domain/commercial-pages/commercial-page-publication-issues';
import { CommercialPageCatalog } from '../../../../core/facades/commercial-pages/commercial-page-catalog';
import { createCommercialProductEditorForm } from '../../../../core/factories/commercial-product-editor-form.factory';
import type { CommercialProductEditorForm } from '../../../../core/types/commercial-page-editor-form';
import { createAdminCommercialPagesI18n } from '../admin-commercial-pages.i18n';
import { groupCommercialProducts, hasCommercialDescriptionLink, removeCommercialProductReferences } from './commercial-product-references';
import { CommercialProductEditor } from './commercial-product-editor';
import { CommercialProductSummary } from './commercial-product-summary';
import { CommercialPublicationIssueMessages } from './commercial-publication-issue-messages';

@Component({
  selector: 'app-commercial-products-editor',
  imports: [ButtonModule, DialogModule, CommercialProductEditor, CommercialProductSummary, CommercialPublicationIssueMessages],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-products-editor.html',
})
export class CommercialProductsEditor {
  readonly diagnostics = input.required<CommercialPagePublicationIssueIndex>();

  protected readonly i18n = createAdminCommercialPagesI18n();
  protected readonly catalog = inject(CommercialPageCatalog);
  protected readonly references = this.catalog.form.controls.catalogReferences;
  protected readonly editorForm = signal<CommercialProductEditorForm | null>(null);
  private readonly sections = this.catalog.form.controls.sections;

  protected productGroups() {
    const options = this.references.controls.map((ref, index) => ({
      ref, index, kind: this.catalog.item(ref.controls.selection)?.kind ?? null,
    }));
    return groupCommercialProducts(options, this.i18n);
  }

  protected openEditor(current?: CommercialProductEditorForm): void {
    const form = createCommercialProductEditorForm();
    if (current) form.reset(current.getRawValue());
    this.editorForm.set(form);
  }

  protected saveProduct(): void {
    const form = this.editorForm();
    if (!form) return;
    form.markAllAsTouched();
    if (form.invalid || !this.catalog.valid(form.controls.selection)) return;
    const index = this.references.controls.findIndex(ref => ref.controls.id.value === form.controls.id.value);
    if (index < 0) this.references.push(form);
    else this.references.setControl(index, form);
    this.references.markAsDirty();
    this.editorForm.set(null);
  }

  protected linked(id: string): boolean {
    return hasCommercialDescriptionLink(this.sections, id);
  }

  protected removeProduct(index: number): void {
    const id = this.references.at(index).controls.id.value;
    if (this.linked(id)) return;
    removeCommercialProductReferences(this.sections, id);
    this.references.removeAt(index);
    this.references.markAsDirty();
  }
}
