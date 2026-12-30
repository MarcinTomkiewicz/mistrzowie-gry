import { NgOptimizedImage } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { provideTranslocoScope } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';

import { Platform } from '../../../../core/services/platform/platform';
import type { UiHeroSlide } from '../../../../core/types/i18n/home';
import { createHeroCarouselI18n } from './hero-carousel.i18n';
import {
  HERO_IMAGE_LOADER_PARAMS,
  HERO_SLIDES_TECH_BY_ID,
} from './hero-carousel.config';

@Component({
  selector: 'app-hero-carousel',
  imports: [RouterLink, ButtonModule, NgOptimizedImage],
  templateUrl: './hero-carousel.html',
  styleUrl: './hero-carousel.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [provideTranslocoScope('home')],
})
export class HeroCarousel {
  private readonly platform = inject(Platform);
  private readonly router = inject(Router);
  protected readonly i18n = createHeroCarouselI18n();

  readonly activeIndex = signal(0);
  readonly userPaused = signal(false);
  readonly heroImageLoaderParams = HERO_IMAGE_LOADER_PARAMS;

  private intervalId: number | null = null;

  constructor() {
    const cancelStart = this.platform.onIdle(
      () => this.tryStartAutoplay(),
      1_500,
    );
    inject(DestroyRef).onDestroy(() => {
      cancelStart();
      this.stopAutoplay();
    });
  }

  readonly slides = computed(() =>
    this.i18n.slidesCopy().flatMap((copy): UiHeroSlide[] => {
      const tech = HERO_SLIDES_TECH_BY_ID.get(copy.id);
      if (!tech) return [];

      return [
        {
          ...copy,
          ...tech,
          imageAlt: 'imageAlt' in copy ? copy.imageAlt : copy.heading,
        },
      ];
    }),
  );

  readonly activeSlide = computed<UiHeroSlide | null>(() => {
    const list = this.slides();
    const idx = this.activeIndex();

    return list[Math.max(0, Math.min(idx, list.length - 1))] ?? null;
  });

  private tryStartAutoplay(): void {
    const prefersReducedMotion = this.platform.matchMedia(
      '(prefers-reduced-motion: reduce)',
    )?.matches;

    if (prefersReducedMotion) return;
    if (this.slides().length <= 1) return;
    if (this.intervalId !== null) return;

    this.intervalId = window.setInterval(() => {
      if (this.userPaused()) return;
      this.next();
    }, 10_000);
  }

  private stopAutoplay(): void {
    if (this.intervalId === null) return;

    window.clearInterval(this.intervalId);
    this.intervalId = null;
  }

  private setActiveIndex(index: number): void {
    const len = this.slides().length;
    if (!len) return;

    this.activeIndex.set(Math.max(0, Math.min(index, len - 1)));
  }

  private shiftActiveIndex(delta: number): void {
    const len = this.slides().length;
    if (!len) return;

    this.activeIndex.set((this.activeIndex() + delta + len) % len);
  }

  prev(): void {
    this.userPaused.set(true);
    this.shiftActiveIndex(-1);
  }

  next(): void {
    this.shiftActiveIndex(1);
  }

  goTo(index: number): void {
    this.userPaused.set(true);
    this.setActiveIndex(index);
  }

  onCtaNavigate(path: string): void {
    void this.router.navigateByUrl(path);
  }

  onCtaKeydown(event: KeyboardEvent, path: string): void {
    if (event.key === 'Enter' || event.key === ' ' || event.code === 'Space') {
      event.preventDefault();
      this.onCtaNavigate(path);
    }
  }
}
