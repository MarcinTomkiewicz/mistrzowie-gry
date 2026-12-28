import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';

import { resolveRichContent } from '../../core/domain/rich-content/rich-content';
import type { RichContentInput } from '../../core/types/rich-content';
import { RichContentInline } from './rich-content-inline';

@Component({
  selector: 'app-rich-content',
  standalone: true,
  imports: [NgTemplateOutlet, RichContentInline],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './rich-content.html',
})
export class RichContent {
  readonly content = input<RichContentInput>(null);
  readonly sectionSpacing = input(true);

  protected readonly sections = computed(
    () => resolveRichContent(this.content())?.sections ?? [],
  );
}
