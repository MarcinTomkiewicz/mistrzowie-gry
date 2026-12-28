import { afterNextRender, Component, inject, Injector, input, model, signal, ChangeDetectionStrategy } from '@angular/core';
import { AccordionModule } from 'primeng/accordion';

@Component({
  selector: 'app-contract-editor-block',
  imports: [AccordionModule],
  templateUrl: './contract-editor-block.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'd-block min-w-0 w-100' },
})
export class ContractEditorBlock {
  readonly heading = input.required<string>();
  readonly count = input.required<number>();
  readonly key = input('content');
  readonly expanded = model(false);
  readonly opening = signal(false);
  private readonly parent = inject(ContractEditorBlock, { skipSelf: true, optional: true });
  private readonly injector = inject(Injector);
  private afterOpen?: () => void;

  protected readonly motion = {
    onAfterEnter: () => this.finishOpening(true),
    onEnterCancelled: () => this.finishOpening(false),
  };

  protected toggle(open: boolean): void {
    this.expanded.set(open);
    if (open) this.opening.set(true);
    else this.finishOpening(false);
  }

  reveal(action: () => void): void {
    if (this.parent && (!this.parent.expanded() || this.parent.opening())) {
      this.parent.reveal(() => this.reveal(action));
    } else if (this.expanded() && !this.opening()) {
      afterNextRender(action, { injector: this.injector });
    } else {
      this.afterOpen ??= action;
      this.toggle(true);
    }
  }

  private finishOpening(completed: boolean): void {
    const action = this.afterOpen;
    this.afterOpen = undefined;
    this.opening.set(false);
    if (completed && action) afterNextRender(action, { injector: this.injector });
  }
}
