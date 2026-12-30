import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import { of, Subject } from 'rxjs';

import common from '../../../../../../public/assets/i18n/pl/common.json';
import copy from '../../../../../../public/assets/i18n/pl/coworkerOnboarding.json';
import { FileUpload } from '../../../../common/file-upload/file-upload';
import type {
  IAdminSharedDocument,
  IAdminSharedDocumentAssignment,
  IRegisterSharedDocumentResult,
} from '../../../../core/interfaces/i-admin-coworker-onboarding';
import type { ICoworkerDocumentDownload } from '../../../../core/interfaces/i-coworker-onboarding';
import { AdminCoworkerOnboarding } from '../../../../core/services/admin-coworker-onboarding/admin-coworker-onboarding';
import { UiConfirm } from '../../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../../core/services/ui-toast/ui-toast';
import { formatTimestampLabel } from '../../../../core/utils/date';
import { SharedDocuments } from './shared-documents';

describe('SharedDocuments', () => {
  const timestamp = '2026-01-02T12:00:00Z';
  const first: IAdminSharedDocument = {
    document_id: 'a',
    title: 'PDF A',
    status: 'active',
    assign_after_onboarding: false,
    current_version_id: 'v1',
    version_number: 1,
    original_filename: 'a.pdf',
    mime_type: 'application/pdf',
    size_bytes: 100,
    source: 'uploaded',
    created_by: 'admin',
    created_at: timestamp,
    updated_at: timestamp,
    assignment_count: 1,
    pending_assignment_count: 0,
    acknowledged_assignment_count: 1,
  };
  const second = {
    ...first,
    document_id: 'b',
    title: 'PDF B',
    current_version_id: 'v2',
  };
  const acknowledgement: IAdminSharedDocumentAssignment = {
    assignment_id: 'assignment',
    document_id: second.document_id,
    source_version_id: second.current_version_id,
    user_id: 'user',
    email: 'user@example.test',
    first_name: 'Anna',
    nickname: 'Lis',
    use_nickname: true,
    onboarding_id: null,
    required_action: 'acknowledge',
    status: 'acknowledged',
    version_number: 1,
    original_filename: 'b.pdf',
    mime_type: 'application/pdf',
    size_bytes: 100,
    acknowledged_at: timestamp,
    created_at: timestamp,
    updated_at: timestamp,
  };

  let fixture: ComponentFixture<SharedDocuments>;
  let page: SharedDocuments;
  let api: jasmine.SpyObj<AdminCoworkerOnboarding>;
  let dialog: Dialog;

  beforeEach(async () => {
    api = jasmine.createSpyObj<AdminCoworkerOnboarding>(
      'AdminCoworkerOnboarding',
      [
        'getSharedDocuments',
        'getSharedDocumentAssignments',
        'getSharedSourceDownload',
        'uploadSharedDocument',
        'archiveSharedDocument',
      ],
    );
    api.getSharedDocuments.and.returnValue(of([first, second]));
    TestBed.configureTestingModule({
      imports: [
        SharedDocuments,
        TranslocoTestingModule.forRoot({
          langs: {
            pl: common,
            'common/pl': common,
            'coworkerOnboarding/pl': copy,
          },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [
        ConfirmationService,
        MessageService,
        { provide: AdminCoworkerOnboarding, useValue: api },
      ],
    });
    fixture = TestBed.createComponent(SharedDocuments);
    page = fixture.componentInstance;
    await fixture.whenStable();
    const modal = fixture.debugElement
      .queryAll(By.directive(Dialog))
      .map((node) => node.injector.get(Dialog))
      .find((item) => item.header() === copy.adminShared.confirmationsTitle);
    if (!modal) throw new Error('Missing document confirmations dialog');
    dialog = modal;
  });

  it('discards the previous request and displays only confirmations for the selected document', async () => {
    const stale = new Subject<readonly IAdminSharedDocumentAssignment[]>();
    const current = new Subject<readonly IAdminSharedDocumentAssignment[]>();
    api.getSharedDocumentAssignments.and.returnValues(stale, current);
    const host: HTMLElement = fixture.nativeElement;
    const buttons = Array.from(host.querySelectorAll('button')).filter(
      (button) => button.textContent.trim() === copy.actions.showConfirmations,
    );
    buttons[0].click();
    buttons[1].click();
    expect(api.getSharedDocumentAssignments.calls.allArgs()).toEqual([
      ['a'],
      ['b'],
    ]);
    expect(stale.observed).toBeFalse();
    stale.error(new Error('late'));
    await fixture.whenStable();
    expect(dialog.visible()).toBeTrue();
    expect(dialog.container()?.textContent).toContain(common.status.loading);
    current.next([acknowledgement]);
    current.complete();
    await fixture.whenStable();
    const content = dialog.container()?.textContent;
    expect(content).toContain(second.title);
    expect(content).not.toContain(first.title);
    expect(content).toContain('Lis');
    expect(content).toContain(acknowledgement.email);
    expect(content).toContain(common.statusPhrases.acknowledged);
    expect(content).toContain(formatTimestampLabel(timestamp));
  });

  it('cancels on close and destruction, and reports only an active read failure', async () => {
    const closed = new Subject<readonly IAdminSharedDocumentAssignment[]>();
    const failed = new Subject<readonly IAdminSharedDocumentAssignment[]>();
    const pending = new Subject<readonly IAdminSharedDocumentAssignment[]>();
    const danger = spyOn(TestBed.inject(UiToast), 'danger');
    api.getSharedDocumentAssignments.and.returnValues(closed, failed, pending);
    page['showAssignments'](first);
    await fixture.whenStable();
    dialog.visible.set(false);
    expect(closed.observed).toBeFalse();
    closed.error(new Error('late'));
    expect(danger).not.toHaveBeenCalled();
    page['showAssignments'](second);
    await fixture.whenStable();
    failed.error(new Error('read failed'));
    await fixture.whenStable();
    expect(dialog.visible()).toBeFalse();
    expect(danger).toHaveBeenCalledOnceWith({
      summary: copy.errors.load.sharedDocuments,
    });
    page['showAssignments'](first);
    expect(pending.observed).toBeTrue();
    fixture.destroy();
    expect(pending.observed).toBeFalse();
  });

  it('requires a new PDF for replacement, prevents duplicate submission and resets to a new document', () => {
    const source = new Subject<ICoworkerDocumentDownload>();
    const upload = new Subject<IRegisterSharedDocumentResult>();
    api.getSharedSourceDownload.and.returnValue(source);
    api.uploadSharedDocument.and.returnValue(upload);
    const form = page['form'];
    const initial = { title: '', assign_after_onboarding: true, file: null };
    expect(form.getRawValue()).toEqual(initial);
    const menu = page['rows']()[0].menu;
    const replace = menu.find(
      (item) => item.label === copy.actions.replaceShared,
    );
    replace?.command?.({ item: replace });
    expect(form.getRawValue()).toEqual({
      title: first.title,
      assign_after_onboarding: false,
      file: null,
    });
    expect(source.observed).toBeTrue();
    const host: HTMLElement = fixture.nativeElement;
    const submit = () => host.querySelector('form')?.requestSubmit();
    submit();
    expect(form.controls.file.touched).toBeTrue();
    expect(form.invalid).toBeTrue();
    expect(api.uploadSharedDocument).not.toHaveBeenCalled();
    const file = new File(['%PDF-'], 'new.pdf', { type: 'application/pdf' });
    fixture.debugElement
      .query(By.directive(FileUpload))
      .injector.get(FileUpload)
      .onSelect({
        originalEvent: new Event('change'),
        files: [file],
        currentFiles: [file],
      });
    expect(form.controls.file.dirty).toBeTrue();
    submit();
    submit();
    expect(api.uploadSharedDocument).toHaveBeenCalledOnceWith(
      first.document_id,
      first.title,
      false,
      file,
    );
    expect(page['busy']()).toBeTrue();
    upload.next({
      document_id: first.document_id,
      version_id: 'v3',
      version_number: 2,
      document_created: false,
      version_created: true,
      assignments_created: 0,
      pending_assignments_revoked: 0,
    });
    upload.complete();
    expect(source.observed).toBeFalse();
    expect(page['busy']()).toBeFalse();
    expect(form.getRawValue()).toEqual(initial);
    expect(form.pristine && form.untouched).toBeTrue();
    expect(api.getSharedDocuments).toHaveBeenCalledTimes(2);
    form.patchValue({ title: second.title, file });
    submit();
    expect(api.uploadSharedDocument).toHaveBeenCalledWith(
      null,
      second.title,
      true,
      file,
    );
  });

  it('rechecks the current document status after the archive decision', () => {
    const decision = new Subject<boolean>();
    spyOn(TestBed.inject(UiConfirm), 'modalDecision').and.returnValue(decision);
    const archive = page['rows']()[0].menu.find(
      (item) => item.label === common.actions.archive,
    );
    archive?.command?.({ item: archive });
    expect(decision.observed).toBeTrue();
    api.getSharedDocuments.and.returnValue(
      of([{ ...first, status: 'archived' }]),
    );
    page['load']();
    decision.next(true);
    expect(api.archiveSharedDocument).not.toHaveBeenCalled();
  });
});
