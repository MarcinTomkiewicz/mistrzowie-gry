import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';

import type { MaterializedReference } from '../../core/types/commercial-materialized';
import type {
  CommercialLayoutCollection,
  CommercialProductCollectionCardsBlock,
  CommercialProductCollectionComparisonTableBlock,
  CommercialProductCollectionTableBlock,
} from '../../core/types/commercial-page-builder';
import { commercialTaxModes, selectCommercialProducts } from '../../core/domain/commercial-pages/commercial-product-collection';
import { CommercialPriceFootnotes } from './commercial-price-footnotes';
import { CommercialProductCollectionCards } from './commercial-product-collection-cards';
import { CommercialProductCollectionTable } from './commercial-product-collection-table';
import { CommercialProductComparisonTable } from './commercial-product-comparison-table';

@Component({
  selector: 'app-commercial-product-collection',
  imports: [
    CommercialPriceFootnotes,
    CommercialProductCollectionCards,
    CommercialProductCollectionTable,
    CommercialProductComparisonTable,
  ],
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-product-collection.html',
})
export class CommercialProductCollection {
  readonly block = input.required<CommercialLayoutCollection>();
  readonly products = input.required<readonly MaterializedReference[]>();
  readonly locale = input.required<string>();

  protected readonly selectedProducts = computed(() =>
    selectCommercialProducts(this.block().productIds, this.products()),
  );
  protected readonly taxModes = computed(() => commercialTaxModes(this.selectedProducts(), this.block()));
  protected readonly cardsBlock = computed(() => {
    const block = this.block();
    return isCardsBlock(block) ? block : null;
  });
  protected readonly tableBlock = computed(() => {
    const block = this.block();
    return isTableBlock(block) ? block : null;
  });
  protected readonly comparisonTableBlock = computed(() => {
    const block = this.block();
    return isComparisonTableBlock(block) ? block : null;
  });
}

function isCardsBlock(
  block: CommercialLayoutCollection,
): block is CommercialProductCollectionCardsBlock {
  return block.presentation.type === 'cards';
}

function isTableBlock(
  block: CommercialLayoutCollection,
): block is CommercialProductCollectionTableBlock {
  return block.presentation.type === 'table';
}

function isComparisonTableBlock(
  block: CommercialLayoutCollection,
): block is CommercialProductCollectionComparisonTableBlock {
  return block.presentation.type === 'comparison_table';
}
