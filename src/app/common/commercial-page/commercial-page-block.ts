import { Component, input, ChangeDetectionStrategy } from '@angular/core';

import type { MaterializedPageSection, MaterializedReference } from '../../core/types/commercial-materialized';
import { RichContent } from '../rich-content/rich-content';
import { CommercialButtonsBlock } from './commercial-buttons-block';
import { CommercialCardsBlock } from './commercial-cards-block';
import { CommercialFaqBlock } from './commercial-faq-block';
import { CommercialProductCollection } from './commercial-product-collection';
import { CommercialTableBlock } from './commercial-table-block';

@Component({
  selector: 'app-commercial-page-block',
  imports: [
    RichContent,
    CommercialButtonsBlock,
    CommercialCardsBlock,
    CommercialFaqBlock,
    CommercialProductCollection,
    CommercialTableBlock,
  ],
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-page-block.html',
})
export class CommercialPageBlock {
  readonly block = input.required<MaterializedPageSection['blocks'][number]>();
  readonly products = input.required<readonly MaterializedReference[]>();
  readonly locale = input.required<string>();
}
