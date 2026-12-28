import { Component, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { IftaLabelModule } from 'primeng/iftalabel';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';

import type { CommercialPagePublicationIssueIndex } from '../../../../core/domain/commercial-pages/commercial-page-publication-issues';
import type { CommercialPageMetadataEditorForm } from '../../../../core/types/commercial-page-editor-form';
import type { AdminCommercialPagesMetadataTranslations } from '../../../../core/types/i18n/admin-commercial-pages';
import { CommercialPageCatalog } from '../../../../core/facades/commercial-pages/commercial-page-catalog';
import { createAdminCommercialPagesI18n } from '../admin-commercial-pages.i18n';
import { CommercialPublicationIssueMessages } from './commercial-publication-issue-messages';

@Component({
  selector: 'app-commercial-page-metadata-editor',
  imports: [
    ReactiveFormsModule,
    IftaLabelModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
    CommercialPublicationIssueMessages,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-page-metadata-editor.html',
})
export class CommercialPageMetadataEditor {
  protected readonly catalog = inject(CommercialPageCatalog);
  protected readonly i18n = createAdminCommercialPagesI18n();
  readonly form = input.required<CommercialPageMetadataEditorForm>();
  readonly diagnostics = input.required<CommercialPagePublicationIssueIndex>();
  readonly copy = input.required<AdminCommercialPagesMetadataTranslations>();
  readonly offer = input.required<boolean>();
  readonly publishedSlug = input.required<string | null>();
  readonly requiredMessage = input.required<string>();
}
