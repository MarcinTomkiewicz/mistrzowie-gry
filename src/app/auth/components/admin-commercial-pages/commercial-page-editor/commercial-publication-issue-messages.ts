import { Component, input, ChangeDetectionStrategy } from '@angular/core';

import { TranslocoPipe } from '@jsverse/transloco';

import type { CommercialPagePublicationIssue } from '../../../../core/types/commercial-page-admin';

@Component({
  selector: 'app-commercial-publication-issue-messages',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (issues().length) {
      <div class="flex-col-start-stretch gap-xs w-100">
        @for (issue of issues(); track issue.path + issue.code + $index) {
          <small class="error-text">
            {{ ('common.' + issue.messageKey) | transloco }}
              @if (issue.reason) { <code>{{ issue.reason }}</code> }
              @if (issue.token) { <code>{{ issue.token }}</code> }
              @if (showPath()) { <code>{{ issue.code }} - {{ issue.path }} - {{ issue.messageKey }}</code> }
          </small>
        }
      </div>
    }
  `,
})
export class CommercialPublicationIssueMessages {
  readonly showPath = input(false);
  readonly issues = input<readonly CommercialPagePublicationIssue[]>([]);
}
