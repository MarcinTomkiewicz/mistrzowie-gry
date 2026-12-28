import { Component, ElementRef, input, output, viewChild, ChangeDetectionStrategy } from '@angular/core';

import { ButtonModule } from 'primeng/button';

import { createCommonActionsI18n } from '../../core/translations/common.i18n';

@Component({
  selector: 'app-item-editor-actions',
  imports: [ButtonModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './item-editor-actions.html',
})
export class ItemEditorActions {
  readonly index = input.required<number>();
  readonly itemCount = input.required<number>();
  readonly disabled = input(false);
  readonly compact = input(false);
  readonly hideSingleItemMoves = input(false);
  readonly itemLabel = input<string>();
  readonly itemId = input<string>();
  readonly copyable = input(false);
  readonly removable = input(true);
  readonly removeIcon = input('pi pi-trash');
  readonly moveUp = output<void>();
  readonly moveDown = output<void>();
  readonly copyItem = output<void>();
  readonly remove = output<void>();

  protected readonly actions = createCommonActionsI18n();
  private readonly upButton = viewChild<unknown, ElementRef<HTMLElement>>('upButton', { read: ElementRef });
  private readonly downButton = viewChild<unknown, ElementRef<HTMLElement>>('downButton', { read: ElementRef });

  focusMoveAction(offset: -1 | 1): void {
    const up = this.upButton()?.nativeElement.querySelector<HTMLButtonElement>('button:not(:disabled)');
    const down = this.downButton()?.nativeElement.querySelector<HTMLButtonElement>('button:not(:disabled)');
    (offset === -1 ? up ?? down : down ?? up)?.focus();
  }

  protected actionLabel(action: string): string | undefined {
    const item = this.itemLabel();
    return item ? `${action} - ${item}` : this.compact() ? action : undefined;
  }
}
