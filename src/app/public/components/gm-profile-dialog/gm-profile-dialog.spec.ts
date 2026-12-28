import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import common from '../../../../../public/assets/i18n/pl/common.json';
import ourTeam from '../../../../../public/assets/i18n/pl/ourTeam.json';
import sessions from '../../../../../public/assets/i18n/pl/sessions.json';
import type { IGmPublicProfile } from '../../../core/interfaces/i-gm-public-profile';
import { Storage } from '../../../core/services/storage/storage';
import { GmProfileDialog } from './gm-profile-dialog';

describe('GmProfileDialog', () => {
  let component: GmProfileDialog;
  let fixture: ComponentFixture<GmProfileDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        GmProfileDialog,
        TranslocoTestingModule.forRoot({
          langs: { pl: common, 'common/pl': common, 'ourTeam/pl': ourTeam, 'sessions/pl': sessions },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [
        { provide: Storage, useValue: jasmine.createSpyObj<Storage>('Storage', ['getPublicUrl']) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GmProfileDialog<IGmPublicProfile>);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
