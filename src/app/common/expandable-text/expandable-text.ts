import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';

import { provideTranslocoScope } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';

import { EXPANDABLE_TEXT_MIN_LINES } from './expandable-text.config';
import { createCommonCtaI18n } from '../../core/translations/common.i18n';
import type { RichContent as RichContentModel } from '../../core/types/rich-content';
import { RichContent } from '../rich-content/rich-content';

@Component({
  selector: 'app-expandable-text',
  imports: [ButtonModule, RichContent],
  host: { class: 'd-block' },
  templateUrl: './expandable-text.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope('common')],
})
export class ExpandableText {
  readonly richContent = input.required<RichContentModel>();
  readonly richContentSectionSpacing = input(true);
  readonly fitTableRow = input(false);

  private readonly preview =
    viewChild.required<ElementRef<HTMLElement>>('preview');
  private readonly toggleButton = viewChild<unknown, ElementRef<HTMLElement>>(
    'toggleButton',
    { read: ElementRef },
  );

  protected readonly cta = createCommonCtaI18n();
  protected readonly expanded = linkedSignal({
    source: this.richContent,
    computation: () => false,
  });
  protected readonly previewLines = signal<number | null>(null);
  protected readonly expandable = signal(false);

  constructor() {
    afterRenderEffect({
      read: (onCleanup) => {
        if (this.expanded()) return;
        // Recheck replacement content even if the clamped box keeps its dimensions.
        this.richContent();
        const preview = this.preview().nativeElement;
        const value = this.fitTableRow()
          ? preview.closest<HTMLElement>('.mg-responsive-table__value')
          : null;
        const row = value?.closest('tr');
        const cells = row?.querySelectorAll<HTMLElement>(
          '.mg-responsive-table__value, .mg-responsive-table__row-heading > span',
        );
        const button = row && this.toggleButton()?.nativeElement;
        const applied = this.previewLines();

        const refresh = () => {
          if (!preview.clientWidth) return;
          const space =
            value &&
            row &&
            cells &&
            getComputedStyle(row).display === 'table-row'
              ? descriptionSpace(cells, value)
              : 0;
          const lines = previewLineLimit(
            preview,
            space,
            button?.offsetHeight ?? 0,
          );
          if (lines !== applied) {
            this.previewLines.set(lines);
          } else {
            this.expandable.set(
              lines !== null && preview.scrollHeight > preview.clientHeight,
            );
          }
        };
        refresh();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(refresh);
        observer.observe(preview);
        if (row) observer.observe(row);
        cells?.forEach((cell) => observer.observe(cell));
        if (button) observer.observe(button);
        onCleanup(() => observer.disconnect());
      },
    });
  }

  protected revealFocusedContent(): void {
    if (this.expandable()) this.expanded.set(true);
  }

  protected toggle(): void {
    this.expanded.update((expanded) => !expanded);
  }
}

function previewLineLimit(
  preview: HTMLElement,
  space: number,
  actionHeight: number,
): number | null {
  if (space <= 0) return EXPANDABLE_TEXT_MIN_LINES;
  if (preview.scrollHeight <= space) return null;
  const line = parseFloat(
    getComputedStyle(preview.querySelector('p, li, h3') ?? preview).lineHeight,
  );
  return line
    ? Math.max(
        EXPANDABLE_TEXT_MIN_LINES,
        Math.floor((space - actionHeight) / line),
      )
    : EXPANDABLE_TEXT_MIN_LINES;
}

// Ignore every description and its action, including those in other comparison columns.
function descriptionSpace(
  cells: NodeListOf<HTMLElement>,
  value: HTMLElement,
): number {
  let tallest = 0;
  let occupied = 0;
  let count = 1;
  cells.forEach((cell) => {
    const descriptions = cell.querySelectorAll<HTMLElement>(
      'app-expandable-text',
    );
    let height = cell.getBoundingClientRect().height;
    descriptions.forEach((description) => {
      height -= description.getBoundingClientRect().height;
    });
    if (cell === value) {
      occupied = height;
      count = descriptions.length;
    } else {
      tallest = Math.max(tallest, height);
    }
  });
  return Math.round((tallest - occupied) / count);
}
