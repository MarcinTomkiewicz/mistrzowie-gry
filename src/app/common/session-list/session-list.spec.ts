import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { ConfirmationService } from 'primeng/api';
import { Table } from 'primeng/table';

import common from '../../../../public/assets/i18n/pl/common.json';
import sessions from '../../../../public/assets/i18n/pl/sessions.json';
import type { ISessionListLabels } from '../../core/interfaces/i-session';
import { SessionList } from './session-list';

describe('SessionList', () => {
  let component: SessionList;
  let fixture: ComponentFixture<SessionList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        SessionList,
        TranslocoTestingModule.forRoot({
          langs: { pl: common, 'common/pl': common, 'sessions/pl': sessions },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [ConfirmationService],
    }).compileComponents();

    fixture = TestBed.createComponent(SessionList);
    fixture.componentRef.setInput('sessions', []);
    fixture.componentRef.setInput('emptyTitle', common.empty.title);
    fixture.componentRef.setInput('emptyDescription', common.empty.description);
    fixture.componentRef.setInput('labels', {
      systemLabel: common.labels.rpgSystem,
      titleLabel: sessions.form.titleLabel,
      difficultyLabel: sessions.form.difficultyLabel,
      playersLabel: sessions.list.playersHeaderLabel,
      minAgeLabel: common.labels.age,
      editLabel: common.actions.edit,
      deleteLabel: common.actions.delete,
    } satisfies ISessionListLabels);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('collapses the previous session and allows closing the current one', () => {
    const table = fixture.debugElement.query(By.directive(Table)).injector.get(Table);
    const first = { id: 'a' };
    const second = { id: 'b' };

    table.toggleRow(first);
    expect(table.isRowExpanded(first)).toBeTrue();
    table.toggleRow(second);
    expect(table.isRowExpanded(first)).toBeFalse();
    expect(table.isRowExpanded(second)).toBeTrue();
    table.toggleRow(second);
    expect(table.isRowExpanded(second)).toBeFalse();
  });
});
