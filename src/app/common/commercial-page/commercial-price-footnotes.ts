import { Component, input, ChangeDetectionStrategy } from '@angular/core';

import { createCommonPriceI18n } from '../../core/translations/common.i18n';
import type { MaterializedTaxMode } from '../../core/types/commercial-materialized';

@Component({
  selector: 'app-commercial-price-footnotes',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @for (mode of modes(); track mode) {
      <p class="mg-section__subtitle mg-section__subtitle--no-margin mg-section__subtitle--full mt-md">
        {{ price().footnotes[mode === 'audience_dependent' ? 'both' : mode] }}
      </p>
    }
  `,
})
export class CommercialPriceFootnotes {
  readonly modes = input.required<readonly MaterializedTaxMode[]>();
  protected readonly price = createCommonPriceI18n();
}
