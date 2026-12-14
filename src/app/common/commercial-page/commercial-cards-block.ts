import { Component, input } from '@angular/core';

import type {
  CommercialCardsBlock as CommercialCardsBlockModel,
} from '../../core/types/commercial-page-builder';
import { RichContent } from '../rich-content/rich-content';
import { commercialDescription } from '../../core/domain/commercial-pages/commercial-product-fields';
import { CommercialReferencePrices } from './commercial-reference-prices';

@Component({
  selector: 'app-commercial-cards-block',
  imports: [RichContent, CommercialReferencePrices],
  host: { class: 'd-block' },
  templateUrl: './commercial-cards-block.html',
})
export class CommercialCardsBlock {
  readonly block = input.required<CommercialCardsBlockModel>();
  readonly locale = input.required<string>();


  protected readonly description = commercialDescription;
}
