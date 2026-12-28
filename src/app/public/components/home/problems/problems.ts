import { Component, computed, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule } from '@angular/router';

import { ButtonModule } from 'primeng/button';

import { provideTranslocoScope } from '@jsverse/transloco';

import { AnimateOnScrollModule } from 'primeng/animateonscroll';
import { IProblemCard } from '../../../../core/interfaces/home/i-problem-card';
import { PROBLEMS_TECH_BY_ID } from './problems.config';
import { createProblemsI18n } from './problems.i18n';

type UiProblemCard = IProblemCard & { id: number };

@Component({
  selector: 'app-problems',
  standalone: true,
  imports: [RouterModule, ButtonModule, AnimateOnScrollModule],
  templateUrl: './problems.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope('home', 'common')],
})
export class Problems {
  readonly i18n = createProblemsI18n();

  readonly header = this.i18n.header;

  readonly items = computed<UiProblemCard[]>(() => {
    const copyList = this.i18n.cardsCopy();
    const nav = this.i18n.nav();

    return copyList
      .map((copy) => {
        const tech = PROBLEMS_TECH_BY_ID.get(copy.id);
        if (!tech) return null;

        return {
          id: copy.id,
          title: copy.title,
          text: copy.text,
          ctaLabel: tech.ctaKey === 'joinProgram'
            ? nav.join
            : tech.ctaKey === 'offerIndividual'
              ? nav.individualOffer
              : tech.ctaKey === 'chaoticThursdays'
                ? nav.chaoticThursdays
                : nav.businessOffer,
          ctaPath: tech.ctaPath,
          icon: tech.icon,
        } satisfies UiProblemCard;
      })
      .filter((item): item is UiProblemCard => !!item);
  });

  trackById = (_: number, item: UiProblemCard): number => item.id;
}
