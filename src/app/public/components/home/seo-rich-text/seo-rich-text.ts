import { Component, ChangeDetectionStrategy } from '@angular/core';

import { provideTranslocoScope } from '@jsverse/transloco';

import { AnimateOnScrollModule } from 'primeng/animateonscroll';

import {
  UiSeoTextColumn,
  UiSeoTextSection,
} from '../../../../core/types/i18n/home';
import { InternalLinkText } from '../../../../common/internal-link-text/internal-link-text';
import { createSeoRichTextI18n } from './seo-rich-text.i18n';

@Component({
  selector: 'app-seo-rich-text',
  standalone: true,
  imports: [AnimateOnScrollModule, InternalLinkText],
  templateUrl: './seo-rich-text.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope('home', 'common')],
})
export class SeoRichText {
  readonly i18n = createSeoRichTextI18n();

  readonly header = this.i18n.header;
  readonly commonLabels = this.i18n.commonLabels;
  readonly columns = this.i18n.columns;

  trackByColId = (_: number, col: UiSeoTextColumn): number => col.id;
  trackBySectionId = (_: number, section: UiSeoTextSection): number => section.id;
  trackByIndex = (i: number): number => i;
}
