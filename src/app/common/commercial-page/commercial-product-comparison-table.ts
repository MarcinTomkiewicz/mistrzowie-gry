import { Component, input, ChangeDetectionStrategy } from '@angular/core';

import { TableModule } from 'primeng/table';

import type { MaterializedReference } from '../../core/types/commercial-materialized';
import type {
  CommercialProductCollectionComparisonTableBlock as CommercialProductComparisonTableBlockModel,
  CommercialComparisonRow,
  CommercialLayoutField,
} from '../../core/types/commercial-page-builder';
import { selectCommercialProductFields } from '../../core/domain/commercial-pages/commercial-product-collection';
import { CommercialProductComparisonValue } from './commercial-product-comparison-value';

@Component({
  selector: 'app-commercial-product-comparison-table',
  imports: [TableModule, CommercialProductComparisonValue],
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './commercial-product-comparison-table.html',
})
export class CommercialProductComparisonTable {
  readonly block =
    input.required<CommercialProductComparisonTableBlockModel>();
  readonly products = input.required<readonly MaterializedReference[]>();
  readonly locale = input.required<string>();
  readonly mixedTax = input.required<boolean>();

  protected fieldsForRow(
    row: CommercialComparisonRow,
  ): CommercialLayoutField[] {
    return selectCommercialProductFields(
      row.fieldIds,
      this.block().fields,
    );
  }
}
