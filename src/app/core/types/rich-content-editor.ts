import type { FormArray, FormControl, FormGroup } from '@angular/forms';

import type { NumericInterval } from './interval';
import type { RichContentInlineTargetType } from './rich-content';

export type RichContentEditorControl = FormGroup<{
  sections: FormArray<RichContentSectionForm>;
}>;

export type RichContentSectionForm = FormGroup<{
  title: FormControl<string>;
  blocks: FormArray<RichContentBlockForm>;
}>;

export type RichContentBlockForm =
  | FormGroup<{
    type: FormControl<'paragraph'>;
    content: FormControl<string>;
  }>
  | FormGroup<{
    type: FormControl<'ordered-list' | 'unordered-list'>;
    items: FormArray<RichContentListItemForm>;
  }>;

export type RichContentListItemForm = FormGroup<{
  content: FormControl<string>;
  blocks: FormArray<RichContentBlockForm>;
}>;

export type RichContentEditorIssue = {
  messageKey: string;
  path: readonly string[];
};

export type RichContentInlineEditTarget = NumericInterval & {
  existing: boolean;
  type: RichContentInlineTargetType;
};
