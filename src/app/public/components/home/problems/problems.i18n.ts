import { computed } from '@angular/core';

import { createCommonNavI18n } from '../../../../core/translations/common.i18n';
import { createScopedSectionsI18n } from '../../../../core/translations/scoped.i18n';
import type {
  ProblemCardCopyRecord,
  ProblemsHeader,
  ProblemsOfferCta,
} from '../../../../core/types/i18n/home';
import { recordValuesSortedBy } from '../../../../core/utils/record-values';

export function createProblemsI18n() {
  const { header, cardsDict, offers } = createScopedSectionsI18n<{
    header: ProblemsHeader;
    cardsDict: ProblemCardCopyRecord;
    offers: ProblemsOfferCta;
  }>('home', {
    header: 'problems.header',
    cardsDict: 'problems.cards',
    offers: 'problems.cta',
  });
  const nav = createCommonNavI18n();

  return {
    header,
    cta: computed(() => ({ ...offers(), joinProgram: nav().join })),
    cardsCopy: computed(() =>
      recordValuesSortedBy(cardsDict(), (item) => item.id),
    ),
  };
}
