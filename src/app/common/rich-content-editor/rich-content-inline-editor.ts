import {
  Component,
  type DoCheck,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { COMPOSITION_BUFFER_MODE, ReactiveFormsModule, type FormControl } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { switchMap } from 'rxjs';

import { LEGAL_DIALOGS } from '../../core/configs/legal-dialogs.config';
import { RichContentInlineHistory } from '../../core/domain/rich-content/rich-content-inline-history';
import {
  parseInlineMarkup,
  escapeInlineMarkupText,
} from '../../core/domain/rich-content/rich-content-inline-markup';
import {
  serializeRichContentInlineMarkup,
  richContentMarkupSelectionToText,
  richContentTextSelectionToMarkup,
  richContentDialogTargetAtCaret,
} from '../../core/domain/rich-content/rich-content-markup-source';
import { toggleRichContentStrong } from '../../core/domain/rich-content/rich-content-inline-operations';
import {
  isRichContentSelectionStrong,
  canApplyRichContentInlineTarget,
  richContentSelectionHasFormat,
} from '../../core/domain/rich-content/rich-content-inline-selection';
import type { NumericInterval } from '../../core/types/interval';
import type { LegalDialogId } from '../../core/types/legal-dialog';
import type { RichContentEditorIssue } from '../../core/types/rich-content-editor';
import type {
  RichContentInlineUpdate,
  RichContentInlineTargetType,
} from '../../core/types/rich-content';
import { createCommonRichContentEditorI18n } from '../../core/translations/common.i18n';
import { RichContentInline } from '../rich-content/rich-content-inline';
import { RichContentInlineTargetEditor } from './rich-content-inline-target-editor';

@Component({
  selector: 'app-rich-content-inline-editor',
  imports: [
    ReactiveFormsModule, TranslocoPipe, ButtonModule, TextareaModule,
    RichContentInline, RichContentInlineTargetEditor,
  ],
  providers: [{ provide: COMPOSITION_BUFFER_MODE, useValue: false }],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './rich-content-inline-editor.html',
})
export class RichContentInlineEditor implements DoCheck {
  readonly control = input.required<FormControl<string>>();
  readonly controlId = input.required<string>();
  readonly issues = input<readonly RichContentEditorIssue[]>([]);
  readonly tokens = input<readonly string[]>([]);
  readonly hideHelp = input(false);
  readonly touchOnEdit = input(false);
  readonly activated = output<RichContentInlineEditor>();

  private readonly controlEvent = toSignal(
    toObservable(this.control).pipe(switchMap((control) => control.events)),
  );
  protected source(): string {
    this.controlEvent();
    return this.control().value;
  }
  protected disabled(): boolean {
    return this.control().disabled;
  }
  protected readonly i18n = createCommonRichContentEditorI18n();
  protected readonly selection = signal<NumericInterval>({ start: 0, end: 0 });
  protected readonly dialogOptions = Object.values(LEGAL_DIALOGS);

  protected markup() {
    const source = this.source();
    if (this.parsed?.source !== source) this.parsed = { source, value: parseInlineMarkup(source) };
    return this.parsed.value;
  }

  protected sourceInvalid(): boolean {
    return this.markup().issues.length > 0;
  }

  protected dialogTarget(): NumericInterval | null {
    const selection = this.selection();
    return selection.start === selection.end
      ? richContentDialogTargetAtCaret(this.source(), selection.start) : null;
  }

  private readonly targetEditor = viewChild(RichContentInlineTargetEditor);
  private readonly textSurface = viewChild<ElementRef<HTMLTextAreaElement>>('textSurface');
  private parsed?: { source: string; value: ReturnType<typeof parseInlineMarkup> };
  private history = new RichContentInlineHistory();
  private historyControl?: FormControl<string>;
  private historySource?: string;
  private hasEdits = false;
  private beforeInput: { source: string; selection: NumericInterval } | null = null;

  ngDoCheck(): void {
    // The parent can reset or replace the control without emitting form events.
    this.syncHistory();
  }

  private syncHistory(): void {
    const control = this.control();
    if (control === this.historyControl && control.value === this.historySource &&
      (!this.hasEdits || control.dirty)) return;

    this.historyControl = control;
    this.historySource = control.value;
    this.hasEdits = false;
    this.history = new RichContentInlineHistory();
    this.beforeInput = null;
    this.selection.set({ start: 0, end: 0 });
    this.targetEditor()?.close();
  }

  private textSelection(): NumericInterval {
    return richContentMarkupSelectionToText(this.source(), this.markup(), this.selection());
  }

  protected strongActive(): boolean {
    if (this.sourceInvalid()) return false;
    const { start, end } = this.textSelection();
    return isRichContentSelectionStrong(this.markup().nodes, start, end);
  }

  protected strongDisabled(): boolean {
    if (this.disabled() || this.sourceInvalid()) return true;
    const { start, end } = this.textSelection();
    return start === end ||
      richContentSelectionHasFormat(this.markup().nodes, start, end, 'link') ||
      richContentSelectionHasFormat(this.markup().nodes, start, end, 'dialog');
  }

  protected targetDisabled(type: RichContentInlineTargetType): boolean {
    if (this.disabled() || this.sourceInvalid()) return true;
    const { start, end } = this.textSelection();
    return !canApplyRichContentInlineTarget(this.markup().nodes, start, end, type);
  }

  protected prepareTextInput(event: InputEvent, textarea: HTMLTextAreaElement): void {
    if (this.disabled()) return;
    this.syncHistory();
    if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
      event.preventDefault();
      this.restoreHistory(event.inputType, textarea);
      return;
    }
    this.beforeInput = {
      source: this.control().value,
      selection: { start: textarea.selectionStart, end: textarea.selectionEnd },
    };
  }

  protected updateText(textarea: HTMLTextAreaElement): void {
    if (this.disabled()) return;
    if (this.beforeInput) {
      this.history.record(this.beforeInput.source, this.beforeInput.selection);
      this.beforeInput = null;
    }
    this.historySource = textarea.value;
    this.hasEdits = true;
    this.finishEdit({ start: textarea.selectionStart, end: textarea.selectionEnd });
  }

  protected handleHistoryKey(event: KeyboardEvent, textarea: HTMLTextAreaElement): void {
    if (this.disabled() || !(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    this.restoreHistory(key === 'y' || event.shiftKey ? 'historyRedo' : 'historyUndo', textarea);
  }

  protected toggleStrong(): void {
    if (this.strongDisabled()) return;
    const { start, end } = this.textSelection();
    this.applyTarget({
      nodes: toggleRichContentStrong(this.markup().nodes, start, end),
      selection: { start, end },
    });
  }

  protected openTargetEditor(type: RichContentInlineTargetType): void {
    if (!this.targetDisabled(type)) this.targetEditor()?.open(type, this.textSelection());
  }

  protected selectTarget(selection: NumericInterval): void {
    const range = richContentTextSelectionToMarkup(this.source(), this.markup(), selection);
    this.setSelection(range.start, range.end);
    this.restoreSelection(range);
  }

  protected applyTarget(state: RichContentInlineUpdate): void {
    if (this.disabled() || this.sourceInvalid() || this.control().value !== this.historySource) return;
    const source = serializeRichContentInlineMarkup(state.nodes);
    const selection = richContentTextSelectionToMarkup(source, parseInlineMarkup(source), state.selection);
    this.commitSource(source, selection);
  }

  insertText(text: string, atEnd = false): void {
    if (this.disabled()) return;
    const range = atEnd
      ? { start: this.source().length, end: this.source().length } : this.selection();
    this.replaceSource(range, escapeInlineMarkupText(text));
  }

  protected completeDialogTarget(dialog: LegalDialogId): void {
    if (this.disabled()) return;
    const range = this.dialogTarget();
    if (range) this.replaceSource(range, dialog);
  }

  protected setSelection(start: number, end: number): void {
    this.selection.set({ start, end });
    this.activated.emit(this);
  }

  private replaceSource(range: NumericInterval, text: string): void {
    const source = this.source().slice(0, range.start) + text + this.source().slice(range.end);
    const caret = range.start + text.length;
    this.commitSource(source, { start: caret, end: caret });
  }

  private commitSource(source: string, selection: NumericInterval): void {
    this.syncHistory();
    this.history.record(this.source(), this.selection());
    this.writeSource(source, selection);
  }

  private writeSource(source: string, selection: NumericInterval): void {
    const control = this.control();
    if (control.disabled) return;
    this.historySource = source;
    this.hasEdits = true;
    control.setValue(source);
    control.markAsDirty();
    this.finishEdit(selection);
    this.restoreSelection(selection);
  }

  private finishEdit(selection: NumericInterval): void {
    if (this.touchOnEdit()) this.control().markAsTouched();
    this.setSelection(selection.start, selection.end);
    this.targetEditor()?.close();
  }

  private restoreSelection(selection: NumericInterval): void {
    const textarea = this.textSurface()?.nativeElement;
    if (!textarea) return;
    textarea.setSelectionRange(selection.start, selection.end);
    textarea.focus();
  }

  private restoreHistory(inputType: 'historyUndo' | 'historyRedo', textarea: HTMLTextAreaElement): void {
    this.syncHistory();
    const selection = { start: textarea.selectionStart, end: textarea.selectionEnd };
    const state = this.history.restore(inputType, this.source(), selection);
    this.beforeInput = null;
    if (!state) return;
    this.writeSource(state.source, state.selection);
  }
}
