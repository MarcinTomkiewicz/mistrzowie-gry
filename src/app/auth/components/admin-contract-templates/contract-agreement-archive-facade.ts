import { afterNextRender, computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';
import { catchError, defer, finalize, map, of, switchMap } from 'rxjs';

import type { IPdfPreview } from '../../../core/interfaces/i-pdf';
import { AdminStaffingRealizationRead } from '../../../core/reads/staffing/admin-staffing-realization-read';
import { AdminContractAgreements, CurrentAgreementPdfMismatch } from '../../../core/services/admin-contract-templates/admin-contract-agreements';
import { Platform } from '../../../core/services/platform/platform';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ContractArchivedAgreement, ContractVersionTarget } from '../../../core/types/contract-agreement';
import { EdgeFunctionError } from '../../../core/types/edge-function-error';
import { edgeAccessErrorKey, isEdgeMutationResultUncertain } from '../../../core/utils/edge-function-error-mapping';
import { normalizeText } from '../../../core/utils/normalize-text';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractTemplatesFacade } from './contract-templates-facade';

type SignedAttempt = {
  readonly row: ContractArchivedAgreement;
  readonly operation: ContractVersionTarget;
  readonly file: File;
};

type SignedUpload =
  | { status: 'saving'; attempt: Pick<SignedAttempt, 'row' | 'file'> }
  | { status: 'uncertain'; attempt: SignedAttempt; accessError: ReturnType<typeof edgeAccessErrorKey> };

@Injectable()
export class ContractAgreementArchiveFacade {
  private readonly api = inject(AdminContractAgreements);
  private readonly catalog = inject(ContractTemplatesFacade);
  private readonly staffing = inject(AdminStaffingRealizationRead);
  private readonly platform = inject(Platform);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly i18n = createAdminContractTemplatesI18n();
  private readonly archive = signal<{
    rows: ContractArchivedAgreement[];
    staffingLabels: ReadonlyMap<string, string> | null;
  } | null>(null);
  private readonly failure = signal<string | null>(null);
  private readonly download = signal(false);
  private readonly upload = signal<SignedUpload | null>(null);
  readonly signedUpload = this.upload.asReadonly();
  readonly blocksExit = computed(() => this.signedUpload() !== null);

  private readonly activePreview = signal<IPdfPreview | null>(null);
  readonly preview = this.activePreview.asReadonly();
  readonly loadError = this.failure.asReadonly();
  readonly downloading = this.download.asReadonly();
  readonly loading = computed(() => this.archive() === null && this.loadError() === null);
  readonly rows = computed(() => this.archive()?.rows ?? []);
  readonly staffingLabels = computed(() => this.archive()?.staffingLabels);
  readonly templateNames = computed(() => new Map(this.catalog.templates().map(({ template_id, original_filename }) =>
    [template_id, original_filename],
  )));
  readonly familiesByKey = this.catalog.familiesByKey;
  readonly filters = new FormGroup({
    query: new FormControl('', { nonNullable: true }),
    staffingId: new FormControl<string | null>(null),
  });
  private readonly filterValues = toSignal(this.filters.valueChanges.pipe(map(() => this.filters.getRawValue())), {
    initialValue: this.filters.getRawValue(),
  });

  readonly staffingOptions = computed(() => {
    const labels = this.staffingLabels();
    const ids = new Set(this.rows().flatMap(({ staffing_realization_id }) => staffing_realization_id ? [staffing_realization_id] : []));
    return [...ids].map((id) => {
      const name = labels?.get(id);
      return { value: id, label: name ? `${name} - ${id}` : id };
    });
  });

  readonly groups = computed(() => {
    const { query: search, staffingId } = this.filterValues();
    const query = normalizeText(search)?.toLocaleLowerCase('pl');
    const groups = new Map<string, ContractArchivedAgreement[]>();
    for (const row of this.rows()) {
      if (staffingId !== null && row.staffing_realization_id !== staffingId) continue;
      if (query && ![
        row.contract_number, row.party_label, row.party_email, row.download_filename, row.signed_download_filename,
        row.counterparty_id, row.document_id, row.staffing_realization_id, row.session_reservation_id, row.customer_entitlement_id,
      ].some((value) => value?.toLocaleLowerCase('pl').includes(query))) continue;
      const group = groups.get(row.counterparty_id);
      if (group) group.push(row);
      else groups.set(row.counterparty_id, [row]);
    }
    return [...groups.values()];
  });

  constructor() {
    afterNextRender(() => this.load());
    this.destroyRef.onDestroy(() => this.closePreview());
    effect((onCleanup) => {
      if (!this.blocksExit()) return;
      onCleanup(this.platform.onWindow('beforeunload', (event) => {
        event.preventDefault();
        event.returnValue = '';
      }));
    });
  }

  load(previous?: ContractArchivedAgreement): void {
    if (this.blocksExit()) return;
    this.archive.set(null);
    this.failure.set(null);
    this.api.listAgreements().pipe(
      switchMap((rows) => {
        if (!rows.some(({ staffing_realization_id }) => staffing_realization_id !== null)) {
          return of({ rows, staffingLabels: new Map<string, string>() });
        }
        return this.staffing.getList().pipe(
          map((realizations) => ({ rows, staffingLabels: new Map(realizations.map(({ id, name }) => [id, name])) })),
          catchError(() => of({ rows, staffingLabels: null })),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (archive) => {
        this.archive.set(archive);
        if (!previous) return;
        const current = archive.rows.find((row) => row.document_id === previous.document_id);
        const copy = this.i18n.archive();
        if (current && current.version_id !== previous.version_id) {
          this.toast.warn({ summary: copy.versionChanged });
        } else {
          this.toast.danger({ summary: current ? copy.integrityFailed : copy.downloadFailed });
        }
      },
      error: (error: unknown) => {
        const accessError = edgeAccessErrorKey(error);
        this.failure.set(accessError ? this.i18n.errors()[accessError] : this.i18n.archive().loadFailed);
      },
    });
  }

  uploadSigned(row: ContractArchivedAgreement, file: File): void {
    if (!this.platform.isBrowser || this.blocksExit() || this.downloading() || this.preview() ||
      row.signed_artifact_id !== null || !this.rows().includes(row)) return;
    this.upload.set({ status: 'saving', attempt: { row, file } });
    defer(() => file.arrayBuffer()).pipe(
      map((bytes): SignedAttempt => {
        if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') throw new Error('Invalid PDF header.');
        return {
          row,
          operation: { operation_id: crypto.randomUUID(), document_id: row.document_id, expected_version_id: row.version_id },
          file: new File([bytes], file.name, { type: file.type }),
        };
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (attempt) => this.sendSigned(attempt),
      error: () => {
        this.upload.set(null);
        this.toast.danger({ summary: this.i18n.archive().signFailed });
      },
    });
  }

  retrySigned(): void {
    const upload = this.signedUpload();
    if (upload?.status === 'uncertain') this.sendSigned(upload.attempt, true);
  }

  private sendSigned(attempt: SignedAttempt, reconciling = false): void {
    this.upload.set({ attempt, status: 'saving' });
    this.api.saveSignedAgreement(attempt.operation, attempt.file, attempt.row).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (receipt) => {
        this.upload.set(null);
        this.load();
        this.toast.success({ summary: this.i18n.archive().signedSaved, detail: receipt.download_filename });
      },
      error: (error: unknown) => {
        const copy = this.i18n.archive();
        const access = edgeAccessErrorKey(error);
        const code = error instanceof EdgeFunctionError ? error.code : null;
        const uncertain = !(error instanceof EdgeFunctionError) ||
          (code !== 'UPLOAD_FAILED' && isEdgeMutationResultUncertain(error));
        // A retry can fail before the RPC, even while parsing the multipart body.
        const inconclusiveRetry = reconciling && (access !== null || code === 'UPLOAD_FAILED' || code === 'VALIDATION_FAILED');
        if (uncertain || inconclusiveRetry) {
          this.upload.set({ attempt, status: 'uncertain', accessError: access });
          return;
        }
        this.upload.set(null);
        if (code === 'CONFLICT' || code === 'NOT_FOUND') this.load();
        if (code === 'CONFLICT') this.toast.warn({ summary: copy.signConflict });
        else this.toast.danger({ summary: access ? this.i18n.errors()[access] : copy.signFailed });
      },
    });
  }

  closePreview(): void {
    const preview = this.preview();
    if (preview) URL.revokeObjectURL(preview.url);
    this.activePreview.set(null);
  }

  openPdf(row: ContractArchivedAgreement, target: 'agreement' | 'signed_agreement', mode: 'preview' | 'download'): void {
    const signed = target === 'signed_agreement';
    const title = signed ? row.signed_download_filename : row.download_filename;
    if (!title || !this.platform.isBrowser || this.blocksExit() || this.downloading() || this.preview()) return;
    this.download.set(true);
    const request = signed ? this.api.readSignedPdf(row) : this.api.readPdf(row.document_id, 'agreement', row);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.download.set(false)),
    ).subscribe({
      next: (blob) => {
        if (mode === 'preview') {
          this.activePreview.set({ url: URL.createObjectURL(blob), title });
        } else {
          this.platform.downloadBlob(blob, title);
          this.toast.success({ summary: this.i18n.agreement().downloadStarted, detail: title });
        }
      },
      error: (error: unknown) => {
        if (error instanceof CurrentAgreementPdfMismatch) return this.load(row);
        const accessError = edgeAccessErrorKey(error);
        const invalid = error instanceof EdgeFunctionError && error.code === 'EDGE_INVALID_SUCCESS_RESPONSE';
        const copy = this.i18n.archive();
        this.toast.danger({ summary: accessError ? this.i18n.errors()[accessError] : invalid ? copy.integrityFailed : copy.downloadFailed });
      },
    });
  }
}
