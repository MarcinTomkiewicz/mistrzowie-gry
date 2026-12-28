import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';

import { commercialTaxModes } from '../../core/domain/commercial-pages/commercial-product-collection';
import { commercialDescription, commercialPriceGroups } from '../../core/domain/commercial-pages/commercial-product-fields';
import type { CommercialCardsBlock as CommercialCardsBlockModel } from '../../core/types/commercial-page-builder';
import { RichContent } from '../rich-content/rich-content';
import { CommercialPriceFootnotes } from './commercial-price-footnotes';
import { CommercialReferencePrices } from './commercial-reference-prices';

@Component({
  selector: 'app-commercial-cards-block',
  imports: [RichContent, CommercialReferencePrices, CommercialPriceFootnotes],
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-cards-block.html',
})
export class CommercialCardsBlock {
  readonly block = input.required<CommercialCardsBlockModel>();
  readonly locale = input.required<string>();

  protected readonly cards = computed(() => this.block().items.map(item => 'catalogId' in item
    ? {
        id: item.id,
        title: item.presentationName,
        body: commercialDescription(item, item.descriptionId),
        product: item,
        groups: commercialPriceGroups(item, 'price'),
      }
    : { ...item, product: null, groups: [] },
  ));
  protected readonly taxModes = computed(() =>
    commercialTaxModes(this.block().items.filter(item => 'catalogId' in item)),
  );
}
