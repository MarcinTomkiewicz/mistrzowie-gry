import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { provideTranslocoScope } from '@jsverse/transloco';
import { AnimateOnScrollModule } from 'primeng/animateonscroll';
import { ButtonModule } from 'primeng/button';

import type { UiProblemCard } from '../../../../core/types/i18n/home';
import { PROBLEMS_TECH_BY_ID } from './problems.config';
import { createProblemsI18n } from './problems.i18n';

@Component({
  selector: 'app-problems',
  imports: [RouterLink, ButtonModule, AnimateOnScrollModule],
  templateUrl: './problems.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope('home', 'common')],
})
export class Problems {
  private readonly i18n = createProblemsI18n();
  protected readonly header = this.i18n.header;

  readonly items = computed(() => {
    const cta = this.i18n.cta();
    return this.i18n.cardsCopy().flatMap((copy): UiProblemCard[] => {
      const tech = PROBLEMS_TECH_BY_ID.get(copy.id);
      if (!tech) return [];

      const { icon, ctaKey, ctaPath } = tech;
      return [{ ...copy, icon, ctaPath, ctaLabel: cta[ctaKey] }];
    });
  });
}
