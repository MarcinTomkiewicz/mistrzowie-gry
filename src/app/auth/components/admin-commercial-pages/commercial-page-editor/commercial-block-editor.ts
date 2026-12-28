import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { IftaLabelModule } from 'primeng/iftalabel';
import { SelectModule } from 'primeng/select';

import { syncCommercialRichTextControls } from '../../../../core/factories/commercial-block-editor-form.factory';

import {
  isCommercialButtonsBlockEditorForm,
  isCommercialCardsBlockEditorForm,
  isCommercialFaqBlockEditorForm,
  isCommercialProductCollectionBlockEditorForm,
  isCommercialRichTextBlockEditorForm,
  isCommercialTableBlockEditorForm,
} from '../../../../core/factories/commercial-block-editor-form.mapper';
import type { CommercialPagePublicationIssueIndex } from '../../../../core/domain/commercial-pages/commercial-page-publication-issues';
import type { CommercialPageBlockEditorForm } from '../../../../core/types/commercial-builder-block-editor-form';
import { createAdminCommercialPagesI18n } from '../admin-commercial-pages.i18n';
import { createCommercialReferenceOptions } from './commercial-product-references';
import { CommercialPublicationIssueMessages } from './commercial-publication-issue-messages';
import { CommercialButtonsBlockEditor } from './commercial-buttons-block-editor';
import { CommercialCardsBlockEditor } from './commercial-cards-block-editor';
import { CommercialFaqBlockEditor } from './commercial-faq-block-editor';
import { CommercialProductCollectionBlockEditor } from './commercial-product-collection-block-editor';
import { RichContentEditor } from '../../../../common/rich-content-editor/rich-content-editor';
import { CommercialTableBlockEditor } from './commercial-table-block-editor';

@Component({
  selector: 'app-commercial-block-editor',
  imports: [
    ReactiveFormsModule, CheckboxModule, IftaLabelModule, SelectModule, CommercialPublicationIssueMessages,
    CommercialButtonsBlockEditor,
    CommercialCardsBlockEditor,
    CommercialFaqBlockEditor,
    CommercialProductCollectionBlockEditor,
    RichContentEditor,
    CommercialTableBlockEditor,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-block-editor.html',
})
export class CommercialBlockEditor {
  readonly form = input.required<CommercialPageBlockEditorForm>();
  readonly diagnostics = input.required<CommercialPagePublicationIssueIndex>();
  readonly controlId = input.required<string>();
  readonly tokens = input<readonly string[]>([]);

  protected readonly refs = createCommercialReferenceOptions();
  protected readonly syncText = syncCommercialRichTextControls;
  protected readonly i18n = createAdminCommercialPagesI18n();
  protected readonly richTextForm = computed(() => {
    const form = this.form();
    return isCommercialRichTextBlockEditorForm(form) ? form : null;
  });
  protected readonly buttonsForm = computed(() => {
    const form = this.form();
    return isCommercialButtonsBlockEditorForm(form) ? form : null;
  });
  protected readonly cardsForm = computed(() => {
    const form = this.form();
    return isCommercialCardsBlockEditorForm(form) ? form : null;
  });
  protected readonly productCollectionForm = computed(() => {
    const form = this.form();
    return isCommercialProductCollectionBlockEditorForm(form) ? form : null;
  });
  protected readonly tableForm = computed(() => {
    const form = this.form();
    return isCommercialTableBlockEditorForm(form) ? form : null;
  });
  protected readonly faqForm = computed(() => {
    const form = this.form();
    return isCommercialFaqBlockEditorForm(form) ? form : null;
  });
}
