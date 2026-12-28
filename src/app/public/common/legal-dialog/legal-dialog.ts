import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';

import { ButtonModule } from 'primeng/button';

import { RichContentInput } from '../../../core/types/rich-content';
import { RichContent } from '../../../common/rich-content/rich-content';

@Component({
  selector: 'app-legal-dialog',
  standalone: true,
  imports: [ButtonModule, RichContent],
  templateUrl: './legal-dialog.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './legal-dialog.scss',
})
export class LegalDialog {
  readonly visible = input(false);
  readonly dialogTitle = input('');
  readonly dialogSubtitle = input('');
  readonly dialogContent = input<RichContentInput>(null);
  readonly closeLabel = input.required<string>();

  readonly visibleChange = output<boolean>();

  protected close(): void {
    this.visibleChange.emit(false);
  }
}
