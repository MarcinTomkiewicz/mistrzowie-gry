import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';

import type { GlobalTimeBlockInput } from '../../../../core/interfaces/i-admin-global-event';
import { formatEventGlobalTimeBlockRange } from '../../../../core/factories/event-global-time-block-form.factory';
import { createEventCoreEditorI18n } from './core-editor.i18n';

@Component({
  selector: 'app-event-global-time-blocks-summary',
  template: `
    @for (block of orderedBlocks(); track block.position) {
      <div class="flex-col-start-stretch gap-xs border radius-sm p-sm min-w-0">
        <strong class="text-wrap-anywhere">{{ block.label }}</strong>
        <div class="flex-row-between-center flex-wrap gap-sm">
          <span class="text-wrap-anywhere">{{ timeRange(block) }}</span>
          <span>{{ i18n.creation().requiredGmCount }}: {{ block.requiredGmCount }}</span>
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'flex-col-start-stretch gap-sm w-100 min-w-0' },
})
export class EventGlobalTimeBlocksSummary {
  readonly blocks = input.required<readonly GlobalTimeBlockInput[]>();
  protected readonly i18n = createEventCoreEditorI18n();
  protected readonly timeRange = formatEventGlobalTimeBlockRange;
  protected readonly orderedBlocks = computed(() => [...this.blocks()].sort((a, b) => a.position - b.position));
}
