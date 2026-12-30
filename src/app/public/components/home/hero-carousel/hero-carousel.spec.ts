import { IMAGE_LOADER, NgOptimizedImage } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';

import common from '../../../../../../public/assets/i18n/pl/common.json';
import home from '../../../../../../public/assets/i18n/pl/home.json';
import { Platform } from '../../../../core/services/platform/platform';
import { HeroCarousel } from './hero-carousel';

describe('HeroCarousel', () => {
  let component: HeroCarousel;
  let fixture: ComponentFixture<HeroCarousel>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HeroCarousel,
        TranslocoTestingModule.forRoot({
          langs: { pl: common, 'common/pl': common, 'home/pl': home },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [
        provideRouter([]),
        {
          provide: IMAGE_LOADER,
          useValue: () => '/logo/logoMG-transparent.png',
        },
      ],
    }).compileComponents();

    spyOn(TestBed.inject(Platform), 'onIdle').and.returnValue(() => {});
    fixture = TestBed.createComponent(HeroCarousel);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('shows the CTA assigned to each slide as the carousel advances', () => {
    const host: HTMLElement = fixture.nativeElement;
    const slides = home.heroCarousel.slides;
    for (const slide of [
      slides['slide-1'],
      slides['slide-2'],
      slides['slide-3'],
      slides['slide-4'],
    ]) {
      const button = host.querySelector('.mg-hero__caption button');
      expect(button?.textContent.trim())
        .withContext(slide.heading)
        .toBe(slide.ctaLabel);
      component.next();
      fixture.detectChanges();
    }
  });

  it('keeps priority on the first image when advancing and returning', () => {
    const image = () =>
      fixture.debugElement
        .query(By.directive(NgOptimizedImage))
        .injector.get(NgOptimizedImage);
    const first = image();
    expect(first.priority).toBeTrue();

    component.next();
    fixture.detectChanges();
    expect(image().ngSrc).not.toBe(first.ngSrc);
    expect(image().priority).toBeFalse();

    component.prev();
    fixture.detectChanges();
    expect(image().ngSrc).toBe(first.ngSrc);
    expect(image().priority).toBeTrue();
  });
});
