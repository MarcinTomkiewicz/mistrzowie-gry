import { inject, Injectable } from '@angular/core';
import { type Observable } from 'rxjs';

import { COWORKER_EDGE_FUNCTION } from '../../configs/coworker-edge-functions.config';
import type {
  IAdminCoworkerDocumentCategory,
  IAdminCoworkerDocumentCategoryEvent,
  IAdminCoworkerOnboardingCandidate,
  IAdminCoworkerOnboardingDetail,
  IAdminCoworkerOnboardingRow,
  IAdminPrivateDocumentUpload,
  IAdminSharedDocument,
  IAdminSharedDocumentAssignment,
  IArchiveSharedDocumentResult,
  ICancelCoworkerOnboardingResult,
  ICompleteCoworkerOnboardingResult,
  IRegisterAdminPrivateDocumentResult,
  IRegisterSharedDocumentResult,
  IRemovePrivateDocumentResult,
  IReviewCoworkerSignedSubmissionResult,
  ISetAdminCoworkerDocumentCategoryResult,
  IStartCoworkerOnboardingResult,
} from '../../interfaces/i-admin-coworker-onboarding';
import type {
  ICoworkerDocumentDownload,
} from '../../interfaces/i-coworker-onboarding';
import type { CoworkerDocumentReviewDecision } from '../../types/coworker-onboarding';
import { Backend } from '../backend/backend';

@Injectable({ providedIn: 'root' })
export class AdminCoworkerOnboarding {
  private readonly backend = inject(Backend);

  getOnboardingCandidates(): Observable<
    readonly IAdminCoworkerOnboardingCandidate[]
  > {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, { action: 'listOnboardingCandidates' });
  }

  getOnboardings(): Observable<readonly IAdminCoworkerOnboardingRow[]> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, { action: 'listOnboardings' });
  }

  getOnboarding(
    onboardingId: string,
  ): Observable<IAdminCoworkerOnboardingDetail> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, {
      action: 'getOnboarding',
      onboarding_id: onboardingId,
    });
  }

  startOnboarding(userId: string): Observable<IStartCoworkerOnboardingResult> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, { action: 'startOnboarding', user_id: userId });
  }

  uploadPrivateDocuments(
    onboardingId: string,
    documents: readonly IAdminPrivateDocumentUpload[],
  ): Observable<readonly IRegisterAdminPrivateDocumentResult[]> {
    const body = new FormData();
    body.append('action', 'uploadPrivateDocuments');
    body.append('onboarding_id', onboardingId);
    body.append(
      'documents',
      JSON.stringify(
        documents.map(({ title, required_action, category }) => ({
          title,
          required_action,
          category,
          requires_signed_upload: required_action === 'upload_signed',
        })),
      ),
    );
    documents.forEach(({ file }) => body.append('files', file));
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, body);
  }

  getDocumentCategories(): Observable<readonly IAdminCoworkerDocumentCategory[]> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, { action: 'listDocumentCategories' });
  }

  saveDocumentCategory(
    categoryKey: string | null,
    name: string,
  ): Observable<Pick<
    IAdminCoworkerDocumentCategory,
    'category_key' | 'category_name' | 'status' | 'updated_at'
  >> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, { action: 'saveDocumentCategory', category_key: categoryKey, name });
  }

  retireDocumentCategory(
    categoryKey: string,
  ): Observable<Pick<
    IAdminCoworkerDocumentCategory,
    'category_key' | 'status' | 'retired_at' | 'document_count'
  >> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, { action: 'retireDocumentCategory', category_key: categoryKey });
  }

  setDocumentCategory(
    onboardingId: string,
    documentIds: readonly string[],
    categoryKey: string,
  ): Observable<ISetAdminCoworkerDocumentCategoryResult> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, {
      action: 'setDocumentCategory',
      onboarding_id: onboardingId,
      document_ids: documentIds,
      category_key: categoryKey,
    });
  }

  getDocumentCategoryHistory(
    categoryKey: string | null,
  ): Observable<readonly IAdminCoworkerDocumentCategoryEvent[]> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, { action: 'listDocumentCategoryHistory', category_key: categoryKey });
  }

  removePrivateDocument(
    documentId: string,
  ): Observable<Omit<IRemovePrivateDocumentResult, 'storage_paths'>> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, {
      action: 'removePrivateDocument',
      document_id: documentId,
    });
  }

  reviewSignedDocument(
    assignmentId: string,
    decision: CoworkerDocumentReviewDecision,
    rejectionReason: string | null,
  ): Observable<Omit<IReviewCoworkerSignedSubmissionResult, 'signed_storage_path'>> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, {
      action: 'reviewSignedDocument',
      assignment_id: assignmentId,
      decision,
      rejection_reason: rejectionReason,
    });
  }

  completeOnboarding(
    onboardingId: string,
  ): Observable<ICompleteCoworkerOnboardingResult> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, {
      action: 'completeOnboarding',
      onboarding_id: onboardingId,
    });
  }

  cancelOnboarding(
    onboardingId: string,
  ): Observable<ICancelCoworkerOnboardingResult> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, {
      action: 'cancelOnboarding',
      onboarding_id: onboardingId,
    });
  }

  getSharedDocuments(): Observable<readonly IAdminSharedDocument[]> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, { action: 'listSharedDocuments' });
  }

  uploadSharedDocument(
    documentId: string | null,
    title: string,
    assignAfterOnboarding: boolean,
    file: File,
  ): Observable<IRegisterSharedDocumentResult> {
    const body = new FormData();
    body.append('action', 'uploadSharedDocument');
    body.append('document_id', documentId ?? '');
    body.append('title', title);
    body.append('assign_after_onboarding', String(assignAfterOnboarding));
    body.append('file', file);
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, body);
  }

  archiveSharedDocument(
    documentId: string,
  ): Observable<IArchiveSharedDocumentResult> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, {
      action: 'archiveSharedDocument',
      document_id: documentId,
    });
  }

  getSharedDocumentAssignments(
    documentId: string,
  ): Observable<readonly IAdminSharedDocumentAssignment[]> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, {
      action: 'listSharedDocumentAssignments',
      document_id: documentId,
    });
  }

  getPrivateSourceDownload(
    versionId: string,
    onboardingId: string,
  ): Observable<ICoworkerDocumentDownload> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, {
      action: 'getDownloadUrl',
      target: 'source',
      version_id: versionId,
      onboarding_id: onboardingId,
    });
  }

  getSharedSourceDownload(
    documentId: string,
  ): Observable<ICoworkerDocumentDownload> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, {
      action: 'getDownloadUrl',
      target: 'source',
      document_id: documentId,
      onboarding_id: null,
    });
  }

  getSignedDownload(
    assignmentId: string,
    onboardingId: string,
  ): Observable<ICoworkerDocumentDownload> {
    return this.backend.invokeEdgeData(COWORKER_EDGE_FUNCTION.adminDocuments, {
      action: 'getDownloadUrl',
      target: 'signed',
      assignment_id: assignmentId,
      onboarding_id: onboardingId,
    });
  }
}
