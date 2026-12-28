import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import type { CatalogImpactIssue } from '../../../core/types/catalog-publication';

@Component({
  selector: 'app-catalog-impact-issues',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <ul class="mg-content-list flex-col-start-stretch gap-xs m-0">
      @for (issue of issues(); track $index) {
        <li class="text-wrap-anywhere">
          <strong>{{ ('common.' + issue.messageKey) | transloco }}</strong>
          <div class="flex-row-start-center flex-wrap gap-xs">
            <code>{{ issue.path }}</code>
            @if (issue.token !== undefined) { <code>{{ issue.token }}</code> }
            @if (issue.reason !== undefined) { <span>{{ issue.reason }}</span> }
          </div>
        </li>
      }
    </ul>
  `,
})
export class CatalogImpactIssues {
  readonly issues = input.required<readonly CatalogImpactIssue[]>();
}
