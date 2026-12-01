import { inject, Injectable } from '@angular/core';
import { type Observable } from 'rxjs';

import { COWORKER_EDGE_FUNCTION } from '../../configs/coworker-edge-functions.config';
import type {
  IAcknowledgeCoworkerDocumentsResult,
  ICoworkerDocumentDownload,
  ICoworkerDocumentPortal,
  IRegisterCoworkerSignedSubmissionResult,
} from '../../interfaces/i-coworker-onboarding';
import type { CoworkerDocumentDownloadTarget } from '../../types/coworker-onboarding';
import { Backend } from '../backend/backend';

@Injectable({ providedIn: 'root' })
export class CoworkerOnboarding {
  private readonly backend = inject(Backend);

  getPortal(): Observable<ICoworkerDocumentPortal> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.documents, { action: 'getPortal' });
  }

  uploadSignedDocument(
    assignmentId: string,
    file: File,
  ): Observable<
    Omit<
      IRegisterCoworkerSignedSubmissionResult,
      'signed_storage_path' | 'replaced_signed_storage_path'
    >
  > {
    const body = new FormData();
    body.append('action', 'uploadSignedDocument');
    body.append('assignment_id', assignmentId);
    body.append('signed_declared', 'true');
    body.append('file', file);
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.documents, body);
  }

  acknowledgeDocuments(
    assignmentIds: readonly string[],
  ): Observable<IAcknowledgeCoworkerDocumentsResult> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.documents, {
      action: 'acknowledgeDocuments',
      assignment_ids: assignmentIds,
    });
  }

  getDownload(
    assignmentId: string,
    target: CoworkerDocumentDownloadTarget,
  ): Observable<ICoworkerDocumentDownload> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.documents, {
      action: 'getDownloadUrl',
      assignment_id: assignmentId,
      target,
    });
  }
}
