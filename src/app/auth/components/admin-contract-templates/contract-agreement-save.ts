import {
  computed,
  type DestroyRef,
  inject,
  Injectable,
  signal,
  type Signal,
} from '@angular/core';
import { firstValueFrom, from, switchMap, tap } from 'rxjs';

import {
  isAgreementUpload,
  matchesAgreementDate,
  matchesContractNumber,
} from '../../../core/domain/client-contracts/contract-agreement-validation';
import { contractPdfSha256 } from '../../../core/domain/client-contracts/contract-pdf-digest';
import { matchesContractValues } from '../../../core/domain/client-contracts/contract-values';
import { AdminContractAgreements } from '../../../core/services/admin-contract-templates/admin-contract-agreements';
import { ContractPdfGenerator } from '../../../core/services/admin-contract-templates/contract-pdf-generator';
import { Platform } from '../../../core/services/platform/platform';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type {
  ContractAgreementDetails,
  ContractAgreementEdit,
  ContractAgreementUpload,
  ContractSeries,
} from '../../../core/types/contract-agreement';
import type { VerifiedContractTemplate } from '../../../core/types/contract-pdf';
import type {
  ContractAgreementSaveState,
  ContractGenerationState,
} from '../../../core/types/contract-preparation-state';
import { EdgeFunctionError } from '../../../core/types/edge-function-error';
import { RpcError } from '../../../core/types/rpc-error';
import { assertEdgeContract } from '../../../core/utils/edge-contract';
import { isEdgeMutationResultUncertain } from '../../../core/utils/edge-function-error-mapping';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { contractAccessError } from './contract-section-errors';

@Injectable()
export class ContractAgreementSave {
  private readonly api = inject(AdminContractAgreements);
  private readonly generator = inject(ContractPdfGenerator);
  private readonly platform = inject(Platform);
  private readonly toast = inject(UiToast);
  private readonly i18n = createAdminContractTemplatesI18n();
  private readonly result = signal<ContractAgreementSaveState>({
    status: 'idle',
  });
  private currentContext?: Signal<boolean>;
  private attempt: {
    operation: ContractAgreementUpload;
    snapshot: VerifiedContractTemplate;
    series: ContractSeries;
    version: number;
    allocation: 'none' | 'allocated' | 'registered';
    number: string | null;
    pdf: Blob | null;
  } | null = null;

  readonly state = this.result.asReadonly();
  readonly blocksExit = computed(() => {
    const state = this.state();
    return (
      state.status === 'saving' ||
      state.status === 'cancelling' ||
      (state.status === 'failed' &&
        (state.cancel || state.recovery === 'reconcile'))
    );
  });

  reset(): void {
    if (this.blocksExit()) return;
    this.attempt = null;
    this.result.set({ status: 'idle' });
  }

  bindContext(current: Signal<boolean>, owner: DestroyRef): void {
    this.currentContext = current;
    owner.onDestroy(() => {
      if (this.currentContext === current) this.currentContext = undefined;
    });
  }

  start(
    preview: Extract<ContractGenerationState, { status: 'filled' }>,
    edit: ContractAgreementEdit | null,
    details: ContractAgreementDetails,
    series: ContractSeries,
  ): void {
    if (
      !this.platform.isBrowser ||
      this.state().status !== 'idle' ||
      !this.currentContext?.()
    )
      return;
    const { snapshot, values, render } = preview;
    const { configuration, status } = snapshot.revision;
    const operation: ContractAgreementUpload = {
      operation_id: crypto.randomUUID(),
      ...(edit
        ? {
            document_id: edit.document_id,
            expected_version_id: edit.version_id,
          }
        : { document_id: null, expected_version_id: null }),
      data: { ...details, values, catalog_terms: null },
    };
    if (
      !configuration ||
      !isAgreementUpload(operation) ||
      !matchesContractValues(values, configuration) ||
      !matchesAgreementDate(
        configuration.fields,
        render,
        details.contract_date,
      ) ||
      (edit
        ? !matchesContractNumber(
            edit.contract_number,
            series,
            details.contract_date,
          )
        : status !== 'active')
    ) {
      this.fail('saveInvalid', 'correct');
      return;
    }
    this.attempt = {
      operation,
      snapshot,
      series,
      version: (edit?.version_number ?? 0) + 1,
      allocation: 'none',
      number: edit?.contract_number ?? null,
      pdf: edit ? preview.pdf : null,
    };
    void this.execute(this.attempt);
  }

  retry(): void {
    const state = this.state();
    if (this.attempt && state.status === 'failed' && state.retry) {
      void this.execute(this.attempt, state.recovery === 'reconcile');
    }
  }

  async cancel(): Promise<void> {
    const state = this.state();
    const attempt = this.attempt;
    if (!attempt || state.status !== 'failed' || !state.cancel) return;
    this.result.set({ status: 'cancelling' });
    try {
      await firstValueFrom(this.api.cancel(attempt.operation.operation_id));
      this.attempt = null;
      if (state.recovery === 'reload') this.fail('reloadRequired', 'reload');
      else this.result.set({ status: 'idle' });
      this.toast.success({ summary: this.i18n.agreement().cancelled });
    } catch (error) {
      // Registration may have won the race with cancellation. Recover its original receipt.
      if (error instanceof RpcError && error.code === '23514') {
        attempt.allocation = 'registered';
        this.fail('receiptPending', 'reconcile', attempt.pdf !== null);
      } else {
        this.result.set({
          ...state,
          retry: false,
          cancelError: contractAccessError(error) ?? 'cancelFailed',
        });
      }
    }
  }

  private async execute(
    attempt: NonNullable<ContractAgreementSave['attempt']>,
    uncertain = false,
  ): Promise<void> {
    this.result.set({ status: 'saving' });
    const { operation, snapshot, series } = attempt;
    const { operation_id, data } = operation;
    try {
      if (!attempt.number) {
        attempt.number = await firstValueFrom(
          this.api.allocate(
            operation_id,
            snapshot.revision,
            series,
            data.contract_date,
          ),
        );
        attempt.allocation = 'allocated';
        uncertain = false;
      }
      if (!attempt.pdf) {
        const generated = await firstValueFrom(
          this.generator.generate(snapshot, data.values, attempt.number),
        );
        if (generated.status !== 'filled')
          return this.fail('renderFailed', 'correct');
        attempt.pdf = generated.pdf;
      }
      const receipt = await firstValueFrom(
        this.api.saveAgreement(operation, attempt.pdf),
      );
      assertEdgeContract(
        receipt.contract_number === attempt.number &&
          receipt.template_id === snapshot.revision.template_id &&
          receipt.version_number === attempt.version,
        'receipt',
        'the finalized number, template and version',
      );
      this.result.set({ status: 'saved', receipt, pdf: attempt.pdf });
      this.attempt = null;
      this.toast.success({
        summary: this.i18n.agreement().saved,
        detail: receipt.contract_number,
      });
    } catch (error) {
      const access = contractAccessError(error);
      if (attempt.allocation === 'registered')
        return this.fail(access ?? 'receiptPending', 'reconcile', true);
      if (attempt.number && !attempt.pdf)
        return this.fail('renderFailed', 'correct', true);
      if (access)
        return this.fail(access, uncertain ? 'reconcile' : 'renew', true);
      if (error instanceof RpcError) {
        if (error.code === '40001' || error.code === 'P0002')
          return this.fail('reloadRequired', 'reload');
        if (['22023', '23505', '23514'].includes(error.code))
          return this.fail('saveRejected', 'correct');
      }
      if (
        error instanceof EdgeFunctionError &&
        error.code === 'UPLOAD_FAILED'
      ) {
        return uncertain
          ? this.fail('reconcile', 'reconcile', true)
          : this.fail('uploadFailed', 'correct', true);
      }
      if (
        error instanceof EdgeFunctionError &&
        !isEdgeMutationResultUncertain(error)
      ) {
        if (error.code === 'CONFLICT')
          return this.fail('reloadRequired', 'reload');
        if (error.code === 'NOT_FOUND')
          return this.fail('resourceMissing', 'correct');
        if (error.code === 'VALIDATION_FAILED')
          return this.fail('saveInvalid', 'correct');
      }
      this.fail('reconcile', 'reconcile', true);
    }
  }

  private fail(
    error: Extract<ContractAgreementSaveState, { status: 'failed' }>['error'],
    recovery: Extract<
      ContractAgreementSaveState,
      { status: 'failed' }
    >['recovery'],
    retry = false,
  ): void {
    const cancel = this.attempt?.allocation === 'allocated';
    this.result.set({ status: 'failed', error, recovery, retry, cancel });
  }

  download(state: Extract<ContractAgreementSaveState, { status: 'saved' }>) {
    const { pdf, receipt } = state;
    return from(pdf.arrayBuffer()).pipe(
      switchMap(contractPdfSha256),
      switchMap((pdf_sha256) =>
        this.api.readPdf(receipt.version_id, 'agreement_version', {
          download_filename: receipt.download_filename,
          pdf_sha256,
          size_bytes: pdf.size,
        }),
      ),
      tap((blob) =>
        this.platform.downloadBlob(blob, receipt.download_filename),
      ),
    );
  }
}
