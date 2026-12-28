import { NgTemplateOutlet } from '@angular/common';
import { Component, input, viewChildren, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule, type AbstractControl, type FormArray } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';

import { escapeInlineMarkupText } from '../../core/domain/rich-content/rich-content-inline-markup';
import {
  createRichContentBlockForm, createRichContentListItemForm, createRichContentSectionForm,
} from '../../core/factories/rich-content-editor-form.factory';
import type {
  RichContentBlockForm, RichContentEditorControl, RichContentListItemForm,
  RichContentEditorIssue,
} from '../../core/types/rich-content-editor';
import type { RichContentEditorBlock } from '../../core/types/rich-content-editor-value';
import {
  createCommonActionsI18n,
  createCommonLabelsI18n,
  createCommonRichContentEditorI18n,
} from '../../core/translations/common.i18n';
import { moveFormArrayControl } from '../../core/utils/form-controls';
import { ItemEditorActions } from '../item-editor-actions/item-editor-actions';
import { RichContentInlineEditor } from './rich-content-inline-editor';

@Component({
  selector: 'app-rich-content-editor',
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    TranslocoPipe,
    ButtonModule,
    InputTextModule,
    ItemEditorActions,
    RichContentInlineEditor,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './rich-content-editor.html',
})
export class RichContentEditor {
  readonly control = input.required<RichContentEditorControl>();
  readonly controlId = input.required<string>();
  readonly label = input.required<string>();
  readonly helpLabel = input<string | null>(null);
  readonly singleSection = input(false);
  readonly tokens = input<readonly string[]>([]);
  readonly issues = input<readonly RichContentEditorIssue[]>([]);

  protected readonly i18n = createCommonRichContentEditorI18n();
  protected readonly actions = createCommonActionsI18n();
  protected readonly labels = createCommonLabelsI18n();
  private readonly inlineEditors = viewChildren(
    RichContentInlineEditor,
  );
  private activeInlineEditor: RichContentInlineEditor | null = null;

  protected sections() {
    return this.control().controls.sections;
  }

  protected blockLabel(type: RichContentEditorBlock['type']): string {
    return this.i18n()[type];
  }

  protected issuesAt(path: readonly string[]): readonly RichContentEditorIssue[] {
    return this.issues().filter((issue) =>
      issue.path.length === path.length &&
      path.every((segment, index) => issue.path[index] === segment)
    );
  }

  protected issuesWithin(path: readonly string[]): readonly RichContentEditorIssue[] {
    return this.issues().filter((issue) =>
      path.every((segment, index) => issue.path[index] === segment)
    );
  }

  protected inlineIssues(path: readonly string[]): readonly RichContentEditorIssue[] {
    return [
      ...this.issuesWithin([...path, 'content']),
      ...this.issuesWithin([...path, 'text']),
    ];
  }

  protected addSection(): void {
    if (this.control().disabled) return;
    const sections = this.sections();
    sections.push(createRichContentSectionForm({ blocks: [{ type: 'paragraph', content: '' }] }));
    sections.markAsDirty();
  }

  protected addBlock(blocks: FormArray<RichContentBlockForm>, type: RichContentEditorBlock['type']): void {
    if (this.control().disabled || blocks.disabled) return;
    blocks.push(createRichContentBlockForm(type === 'paragraph'
      ? { type, content: '' }
      : { type, items: [{ content: '' }] }));
    blocks.markAsDirty();
  }

  protected addListItem(items: FormArray<RichContentListItemForm>): void {
    if (this.control().disabled || items.disabled) return;
    items.push(createRichContentListItemForm({ content: '' }));
    items.markAsDirty();
  }

  protected activateInlineEditor(
    editor: RichContentInlineEditor,
  ): void {
    this.activeInlineEditor = editor;
  }

  protected insertToken(syntax: string): void {
    if (this.control().disabled) return;
    const editors = this.inlineEditors();
    const activeEditor = this.activeInlineEditor &&
      editors.includes(this.activeInlineEditor)
      ? this.activeInlineEditor
      : null;
    const editor = activeEditor ?? editors[0];
    if (editor) {
      editor.insertText(syntax, activeEditor === null);
      return;
    }

    const sections = this.sections();
    if (sections.length === 0) this.addSection();
    const blocks = sections.at(0).controls.blocks;
    const paragraph = blocks.controls.find((block) => 'content' in block.controls);
    if (paragraph && 'content' in paragraph.controls) {
      const { content } = paragraph.controls;
      content.setValue(content.value + escapeInlineMarkupText(syntax));
      content.markAsDirty();
      return;
    }

    blocks.push(createRichContentBlockForm({ type: 'paragraph', content: escapeInlineMarkupText(syntax) }));
    blocks.markAsDirty();
  }

  protected removeItem<TControl extends AbstractControl>(items: FormArray<TControl>, index: number): void {
    if (this.control().disabled || items.disabled) return;
    items.removeAt(index);
    items.markAsDirty();
    this.activeInlineEditor = null;
  }

  protected moveItem<TControl extends AbstractControl>(items: FormArray<TControl>, index: number, offset: -1 | 1): void {
    if (this.control().disabled || items.disabled) return;
    moveFormArrayControl(items, index, index + offset);
  }
}
