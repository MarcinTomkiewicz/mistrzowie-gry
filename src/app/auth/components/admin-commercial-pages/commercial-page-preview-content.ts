import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { provideTranslocoScope } from '@jsverse/transloco';

import { CommercialPageRenderer } from '../../../common/commercial-page/commercial-page-renderer';
import { CommercialPagePreviews } from '../../../core/facades/commercial-pages/commercial-page-previews';
import { createCommercialPublicationErrorsI18n } from '../admin-commercial-catalog/commercial-catalog.i18n';
import { createAdminCommercialPagesI18n } from './admin-commercial-pages.i18n';
import { CommercialPublicationIssueMessages } from './commercial-page-editor/commercial-publication-issue-messages';

@Component({
  selector: 'app-commercial-page-preview-content',
  imports: [CommercialPageRenderer, CommercialPublicationIssueMessages],
  providers: [provideTranslocoScope('adminCommercialCatalog', 'commercialPages')],
  host: { class: 'flex-col-start-stretch gap-sm w-100 min-w-0' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let copy = i18n.previewPage();
    @let source = preview.source();
    @if (source) {
      <div class="flex-row-start-center flex-wrap gap-sm">
        @if (source === 'published') {
          <span class="tag-badge tag-badge--success">{{ i18n.publicationToast().publishSuccessSummary }}</span>
        } @else {
          <span class="tag-badge tag-badge--warn">{{ source === 'unsaved' ? copy.unsaved : copy.persistedBadge }}</span>
          @if (preview.revision(); as revision) { <span>{{ copy.revision }}: {{ revision }}</span> }
        }
        <span>{{ source === 'publication' || source === 'published' ? copy.published : copy.draft }}</span>
      </div>
    }
    @if (preview.loading()) {
      <div role="status" class="flex-row-center-center gap-sm p-md">
        <i class="pi pi-spinner pi-spin" aria-hidden="true"></i>{{ i18n.commonStatus().loading }}
      </div>
    }
    @if (preview.failure(); as failure) {
      <div role="alert" class="flex-col-start-stretch gap-xs error-text">
        <span>{{ errors()[failure.kind] }} <code>{{ failure.code }}</code></span>
        @if (failure.diagnostic && 'documentId' in failure.diagnostic) { <code>{{ failure.diagnostic.documentId }}</code> }
        @if (failure.detail) { <code>{{ failure.detail }}</code> }
      </div>
    }
    @if (preview.issues().length) {
      <strong>{{ i18n.publication().validationIssues }}</strong>
      <app-commercial-publication-issue-messages [issues]="preview.issues()" [showPath]="true" />
    }
    @if (preview.document(); as document) {
      <app-commercial-page-renderer [document]="document" />
    }
  `,
})
export class CommercialPagePreviewContent {
  protected readonly i18n = createAdminCommercialPagesI18n();
  protected readonly errors = createCommercialPublicationErrorsI18n();
  protected readonly preview = inject(CommercialPagePreviews);
}
