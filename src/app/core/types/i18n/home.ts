import type {
  heroCarousel,
  problems,
} from '../../../../../public/assets/i18n/pl/home.json';
import type { IHeroSlide } from '../../interfaces/home/i-hero-slide';
import type { IProblemCard } from '../../interfaces/home/i-problem-card';

export type HeroSlideCopy =
  (typeof heroCarousel.slides)[keyof typeof heroCarousel.slides];

export type HeroCarouselAria = typeof heroCarousel.aria;

export type HeroSlideTech = {
  id: number;
  ctaPath: string;
  imageSrc: string;
};

export type UiHeroSlide = IHeroSlide & { id: number };

export type ProblemsHeader = typeof problems.header;

export type ProblemCardCopyRecord = typeof problems.cards;

export type ProblemsOfferCta = typeof problems.cta;

export type ProblemCardTech = Pick<IProblemCard, 'ctaPath' | 'icon'> & {
  ctaKey: 'joinProgram' | keyof ProblemsOfferCta;
};

export type UiProblemCard = IProblemCard & { id: number };

export type ProgramsCardCopy = {
  id: number;
  title: string;
  intro: string;
  bullets: string[];
};

export type ProgramsCardCopyRaw = {
  id: number;
  title: string;
  intro: string;
  bullets?: Record<string, string>;
};

export type ProgramsCtaKey = 'checkDetails' | 'seeProgram';

export type ProgramsHeader = {
  title: string;
  subtitle: string;
};

export type SeoTextSectionCopy = {
  id: number;
  title: string;
  paragraphs: Record<string, string>;
};

export type SeoTextColumnCopy = {
  id: number;
  sections: Record<string, SeoTextSectionCopy>;
};

export type UiSeoTextSection = {
  id: number;
  title: string;
  paragraphs: string[];
};

export type UiSeoTextColumn = {
  id: number;
  sections: UiSeoTextSection[];
};

export type SeoTextHeader = {
  subtitle: string;
};
