import {
  Component,
  computed,
  input,
  ChangeDetectionStrategy,
} from '@angular/core';

import {
  createCommonLabelsI18n,
  createCommonPriceI18n,
} from '../../core/translations/common.i18n';
import type { Price } from '../../core/types/price';
import { formatCurrency, formatPrice } from '../../core/utils/price-format';

@Component({
  selector: 'app-price-value',
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './price-value.html',
})
export class PriceValue {
  readonly price = input.required<Price>();
  readonly locale = input.required<string>();
  readonly accent = input(false);
  readonly precisePercentage = input(false);
  readonly amountOnly = input<'symbol' | 'code' | null>(null);

  private readonly i18n = createCommonPriceI18n();
  private readonly labels = createCommonLabelsI18n();

  protected readonly formatted = computed(() => {
    const price = this.price();
    const display = this.amountOnly();
    if (display && price.type === 'fixed') {
      return {
        value: formatCurrency(
          price.amount,
          price.currency,
          this.locale(),
          display,
        ),
        note: price.note,
      };
    }
    return formatPrice(
      price,
      this.i18n().presentation,
      this.labels().fromLowercase,
      this.locale(),
      this.precisePercentage(),
    );
  });
}
