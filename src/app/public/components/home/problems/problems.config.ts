import type { ProblemCardTech } from '../../../../core/types/i18n/home';

export const PROBLEMS_TECH_BY_ID = new Map<number, ProblemCardTech>([
  [
    1,
    {
      ctaPath: '/dolacz-do-druzyny',
      icon: 'pi pi-uprising',
      ctaKey: 'joinProgram',
    },
  ],
  [
    2,
    {
      ctaPath: '/offer/oferta-imprezowa',
      icon: 'pi pi-treasure-map',
      ctaKey: 'offerEvent',
    },
  ],
  [
    3,
    {
      ctaPath: '/offer/prywatne-sesje-rpg',
      icon: 'pi pi-embraced-energy',
      ctaKey: 'offerIndividual',
    },
  ],
  [
    4,
    {
      ctaPath: '/offer/oferta-biznesowa',
      icon: 'pi pi-teacher',
      ctaKey: 'offerBusiness',
    },
  ],
]);
