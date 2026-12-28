import { Component, computed, input, model, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { IftaLabelModule } from 'primeng/iftalabel';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';

import {
  COMMERCIAL_SECTION_SURFACES,
  COMMERCIAL_TEXT_ALIGNS,
} from '../../../../core/configs/commercial-pages.config';
import type { CommercialPagePublicationIssueIndex } from '../../../../core/domain/commercial-pages/commercial-page-publication-issues';
import type { CommercialSectionEditorForm } from '../../../../core/types/commercial-page-editor-form';
import { createAdminCommercialPagesI18n } from '../admin-commercial-pages.i18n';
import { CommercialBlocksEditor } from './commercial-blocks-editor';
import { CommercialPublicationIssueMessages } from './commercial-publication-issue-messages';

@Component({
  selector: 'app-commercial-section-editor',
  imports: [
    ReactiveFormsModule,
    IftaLabelModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
    CommercialBlocksEditor,
    CommercialPublicationIssueMessages,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-section-editor.html',
})
export class CommercialSectionEditor {
  readonly form = input.required<CommercialSectionEditorForm>();
  readonly diagnostics = input.required<CommercialPagePublicationIssueIndex>();
  readonly controlId = input.required<string>();
  readonly tokens = input<readonly string[]>([]);
  readonly activeBlockId = model<string | null>(null);

  protected readonly i18n = createAdminCommercialPagesI18n();
  protected readonly surfaceOptions = computed(() => {
    const labels = this.i18n.sectionSurface();
    return COMMERCIAL_SECTION_SURFACES.map((value) => ({
      value,
      label: labels[value],
    }));
  });
  protected readonly textAlignOptions = computed(() => {
    const labels = this.i18n.textAlign();
    return COMMERCIAL_TEXT_ALIGNS.map((value) => ({
      value,
      label: labels[value],
    }));
  });
}
