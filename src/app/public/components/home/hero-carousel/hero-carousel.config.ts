import { HeroSlideTech } from '../../../../core/types/i18n/home';

export const HERO_SLIDES_TECH: readonly HeroSlideTech[] = [
  {
    id: 1,
    ctaPath: '/offer/dolacz-do-druzyny',
    imageSrc: 'hero-1.avif',
  },
  {
    id: 2,
    ctaPath: '/offer/oferta-imprezowa',
    imageSrc: 'hero-2.avif',
  },
  {
    id: 3,
    ctaPath: '/offer/gry-fabularne-dla-instytucji',
    imageSrc: 'hero-3.avif',
  },
  {
    id: 4,
    ctaPath: '/offer/oferta-biznesowa',
    imageSrc: 'hero-4.avif',
  },
] as const;

export const HERO_IMAGE_LOADER_PARAMS = {
  transform: {
    f: 'auto',
    q: 60,
  },
} as const;

export const HERO_SLIDES_TECH_BY_ID = new Map<number, HeroSlideTech>(
  HERO_SLIDES_TECH.map((slide) => [slide.id, slide]),
);
