import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';

import common from '../../../../../../public/assets/i18n/pl/common.json';
import home from '../../../../../../public/assets/i18n/pl/home.json';
import { Problems } from './problems';

describe('Problems', () => {
  it('pairs each problem with the label and icon of its destination', async () => {
    TestBed.configureTestingModule({
      imports: [
        Problems,
        TranslocoTestingModule.forRoot({
          langs: { pl: common, 'common/pl': common, 'home/pl': home },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [provideRouter([])],
    });

    const fixture = TestBed.createComponent(Problems);
    await fixture.whenStable();

    const { cta } = home.problems;
    expect(
      fixture.componentInstance
        .items()
        .map(({ id, ctaPath, ctaLabel, icon }) => [
          id,
          ctaPath,
          ctaLabel,
          icon,
        ]),
    ).toEqual([
      [1, '/dolacz-do-druzyny', common.nav.join, 'pi pi-uprising'],
      [2, '/offer/oferta-imprezowa', cta.offerEvent, 'pi pi-treasure-map'],
      [
        3,
        '/offer/prywatne-sesje-rpg',
        cta.offerIndividual,
        'pi pi-embraced-energy',
      ],
      [4, '/offer/oferta-biznesowa', cta.offerBusiness, 'pi pi-teacher'],
    ]);
  });
});
