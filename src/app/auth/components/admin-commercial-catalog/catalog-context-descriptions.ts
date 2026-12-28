import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';

import { AccordionModule } from 'primeng/accordion';

import { RichContent } from '../../../common/rich-content/rich-content';
import type { CatalogDescription } from '../../../core/types/commercial-catalog';

@Component({
  selector: 'app-catalog-context-descriptions',
  imports: [AccordionModule, RichContent],
  host: { class: 'd-contents' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (activeDescriptions().length) {
      <p-accordion [multiple]="true">
        @for (description of activeDescriptions(); track description.id) {
          <p-accordion-panel [value]="description.id">
            <p-accordion-header>{{ description.name }}</p-accordion-header>
            <p-accordion-content><app-rich-content [content]="description.content" /></p-accordion-content>
          </p-accordion-panel>
        }
      </p-accordion>
    }
  `,
})
export class CatalogContextDescriptions {
  readonly descriptions = input.required<readonly Pick<CatalogDescription, 'id' | 'name' | 'content' | 'archived'>[]>();
  protected readonly activeDescriptions = computed(() => this.descriptions().filter(({ archived }) => !archived));
}
