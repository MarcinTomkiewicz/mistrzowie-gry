import { afterNextRender, computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup } from '@angular/forms';
import { catchError, finalize, map, of, switchMap, tap } from 'rxjs';

import { CONTRACT_AGREEMENT_PDF_PATH_PREFIX } from '../../../core/configs/admin-contract-templates.config';
import { readVerifiedContractPdfBytes } from '../../../core/reads/client-contracts/verified-contract-pdf';
import { AdminStaffingRealizationRead } from '../../../core/reads/staffing/admin-staffing-realization-read';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import { DocumentFiles } from '../../../core/services/document-files/document-files';
import { Platform } from '../../../core/services/platform/platform';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ContractArchivedAgreement } from '../../../core/types/contract-agreement';
import { assertEdgeContract } from '../../../core/utils/edge-contract';
import { edgeAccessErrorKey } from '../../../core/utils/edge-function-error-mapping';
import { normalizeText } from '../../../core/utils/normalize-text';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractTemplatesFacade } from './contract-templates-facade';

@Injectable()
export class ContractAgreementArchiveFacade {
  private readonly api = inject(AdminContractTemplates);
  private readonly catalog = inject(ContractTemplatesFacade);
  private readonly staffing = inject(AdminStaffingRealizationRead);
  private readonly files = inject(DocumentFiles);
  private readonly platform = inject(Platform);
  private readonly toast = inject(UiToast);
  private readonly destroyRef = inject(DestroyRef);
  private readonly i18n = createAdminContractTemplatesI18n();
  private readonly archive = signal<{
    rows: ContractArchivedAgreement[];
    staffingLabels: ReadonlyMap<string, string> | null;
  } | null>(null);
  private readonly failure = signal<string | null>(null);
  private readonly download = signal<string | null>(null);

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
        row.party_label, row.party_email, row.download_filename, row.counterparty_id, row.document_id,
        row.staffing_realization_id, row.session_reservation_id, row.customer_entitlement_id,
      ].some((value) => value?.toLocaleLowerCase('pl').includes(query))) continue;
      const group = groups.get(row.counterparty_id);
      if (group) group.push(row);
      else groups.set(row.counterparty_id, [row]);
    }
    return [...groups.values()];
  });

  constructor() {
    afterNextRender(() => this.load());
  }

  load(): void {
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
      next: (archive) => this.archive.set(archive),
      error: (error: unknown) => {
        const accessError = edgeAccessErrorKey(error);
        this.failure.set(accessError ? this.i18n.errors()[accessError] : this.i18n.archive().loadFailed);
      },
    });
  }

  downloadPdf(agreement: ContractArchivedAgreement): void {
    if (!this.platform.isBrowser || this.downloading() !== null) return;
    this.download.set(agreement.document_id);
    const request = this.api.getDownloadUrl(agreement.document_id, 'agreement');
    this.files.readPrivatePdf(request, CONTRACT_AGREEMENT_PDF_PATH_PREFIX).pipe(
      switchMap(({ blob, filename }) => {
        assertEdgeContract(filename === agreement.download_filename, 'filename', 'the filename archived for this agreement');
        return readVerifiedContractPdfBytes(blob, agreement).pipe(tap(() => this.platform.downloadBlob(blob, filename)));
      }),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.download.set(null)),
    ).subscribe({
      next: () => this.toast.success({ summary: this.i18n.agreement().downloadStarted, detail: agreement.download_filename }),
      error: (error: unknown) => {
        const accessError = edgeAccessErrorKey(error);
        this.toast.danger({ summary: accessError ? this.i18n.errors()[accessError] : this.i18n.archive().downloadFailed });
      },
    });
  }
}
