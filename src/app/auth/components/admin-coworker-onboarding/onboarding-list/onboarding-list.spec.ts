import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';

import common from '../../../../../../public/assets/i18n/pl/common.json';
import coworkerOnboarding from '../../../../../../public/assets/i18n/pl/coworkerOnboarding.json';
import type {
  IAdminCoworkerOnboardingCandidate,
  IAdminCoworkerOnboardingRow,
} from '../../../../core/interfaces/i-admin-coworker-onboarding';
import { AdminCoworkerOnboarding } from '../../../../core/services/admin-coworker-onboarding/admin-coworker-onboarding';
import { OnboardingList } from './onboarding-list';

describe('OnboardingList', () => {
  const started = '2026-01-02T12:00:00Z';
  const active: IAdminCoworkerOnboardingRow = {
    onboarding_id: 'b',
    user_id: 'active',
    first_name: 'Ewa',
    nickname: 'Żaba',
    use_nickname: true,
    email: null,
    status: 'in_progress',
    started_at: started,
    started_by: 'admin',
    created_at: started,
    updated_at: started,
    cancelled_at: null,
    cancelled_by: null,
    completed_at: null,
    completed_by: null,
    private_document_count: 2,
    pending_private_action_count: 2,
    questionnaire_exists: true,
    questionnaire_complete: true,
    questionnaire_validated: false,
    private_pending_signature_count: 1,
    private_pending_acknowledgement_count: 0,
    private_submitted_count: 1,
    private_rejected_count: 0,
    private_accepted_count: 0,
    shared_pending_acknowledgement_count: 1,
    shared_acknowledged_count: 2,
  };
  const onboardings: IAdminCoworkerOnboardingRow[] = [
    active,
    { ...active, onboarding_id: 'a', user_id: 'other', first_name: 'Maria' },
    {
      ...active,
      onboarding_id: 'c',
      user_id: 'finished',
      first_name: 'Anna',
      nickname: null,
      status: 'completed',
      completed_at: '2026-01-05T12:00:00Z',
      completed_by: 'admin',
      questionnaire_validated: true,
      pending_private_action_count: 0,
      private_pending_signature_count: 0,
      private_submitted_count: 0,
      private_accepted_count: 2,
      shared_pending_acknowledgement_count: 0,
      shared_acknowledged_count: 0,
    },
    { ...active, onboarding_id: 'd', user_id: 'removed', status: 'cancelled' },
  ];
  const candidates: IAdminCoworkerOnboardingCandidate[] = [
    'active',
    'finished',
    'removed',
    'new',
  ].map((user_id) => ({
    user_id,
    email: user_id + '@example.test',
    first_name: 'Bartek',
    nickname: null,
    use_nickname: false,
    app_role: 'gm',
  }));

  let list: OnboardingList;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [
        OnboardingList,
        TranslocoTestingModule.forRoot({
          langs: {
            pl: common,
            'common/pl': common,
            'coworkerOnboarding/pl': coworkerOnboarding,
          },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [
        provideRouter([]),
        ConfirmationService,
        MessageService,
        {
          provide: AdminCoworkerOnboarding,
          useValue: {
            getOnboardings: () => of(onboardings),
            getOnboardingCandidates: () => of(candidates),
          } satisfies Pick<
            AdminCoworkerOnboarding,
            'getOnboardings' | 'getOnboardingCandidates'
          >,
        },
      ],
    });
    const fixture = TestBed.createComponent(OnboardingList);
    list = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('excludes cancelled and previously onboarded candidates and preserves unavailable vs zero counts', () => {
    expect(
      list['filteredRows']().map((row) => [
        row.id,
        row.displayName,
        row.status,
        row.pendingActions,
        row.privateAcceptedCount,
        row.sharedAcknowledgedCount,
        row.questionnaireLabel,
      ]),
    ).toEqual([
      [
        'c',
        'Anna',
        'completed',
        0,
        2,
        0,
        coworkerOnboarding.fields.questionnaireValidated,
      ],
      [
        'candidate:new',
        'Bartek',
        'not_started',
        0,
        null,
        null,
        common.values.notApplicable,
      ],
      [
        'a',
        'Żaba',
        'in_progress',
        3,
        0,
        null,
        coworkerOnboarding.fields.questionnaireComplete,
      ],
      [
        'b',
        'Żaba',
        'in_progress',
        3,
        0,
        null,
        coworkerOnboarding.fields.questionnaireComplete,
      ],
    ]);
  });

  it('combines normalized search, pending and status filters and reconciles completed visibility', () => {
    const form = list['filterForm'];
    list['first'].set(10);
    form.patchValue({ searchText: '  eWA ', pendingOnly: true });
    expect(list['first']()).toBe(0);
    expect(list['filteredRows']().map((row) => row.id)).toEqual(['b']);
    form.patchValue({ searchText: 'NEW@' });
    expect(list['filteredRows']()).toEqual([]);
    form.patchValue({ pendingOnly: false });
    expect(list['filteredRows']().map((row) => row.id)).toEqual([
      'candidate:new',
    ]);
    form.patchValue({
      searchText: '',
      showCompleted: false,
      status: 'completed',
    });
    list['onStatusChange']();
    expect(list['filteredRows']().map((row) => row.id)).toEqual(['c']);
    form.controls.showCompleted.setValue(false);
    list['onShowCompletedChange']();
    expect(form.controls.status.value).toBe('all');
    expect(list['filteredRows']().map((row) => row.id)).toEqual([
      'candidate:new',
      'a',
      'b',
    ]);
  });

  it('reverses only the primary ordering and resets the page only on a sort change', () => {
    const ids = () => list['filteredRows']().map((row) => row.id);
    list['first'].set(10);
    list['onSort']({ field: 'displayName', order: 1 });
    expect(list['first']()).toBe(10);
    list['onSort']({ field: 'status', order: -1 });
    expect(list['first']()).toBe(0);
    expect(ids()).toEqual(['c', 'a', 'b', 'candidate:new']);
    list['onSort']({ field: 'pendingActions', order: -1 });
    expect(ids()).toEqual(['a', 'b', 'c', 'candidate:new']);
    list['onSort']({ field: 'pendingActions', order: 1 });
    expect(ids()).toEqual(['c', 'candidate:new', 'a', 'b']);
  });
});
