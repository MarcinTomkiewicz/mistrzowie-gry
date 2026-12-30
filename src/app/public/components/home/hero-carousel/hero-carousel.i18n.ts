import { computed } from '@angular/core';

import { createScopedSectionsI18n } from '../../../../core/translations/scoped.i18n';
import type {
  HeroCarouselAria,
  HeroSlideCopy,
} from '../../../../core/types/i18n/home';
import { recordValuesSortedBy } from '../../../../core/utils/record-values';

export function createHeroCarouselI18n() {
  const { aria, slidesDict } = createScopedSectionsI18n<{
    aria: HeroCarouselAria;
    slidesDict: Record<string, HeroSlideCopy>;
  }>('home', {
    aria: 'heroCarousel.aria',
    slidesDict: 'heroCarousel.slides',
  });

  return {
    aria,
    slidesCopy: computed(() =>
      recordValuesSortedBy(slidesDict(), (item) => item.id),
    ),
  };
}
