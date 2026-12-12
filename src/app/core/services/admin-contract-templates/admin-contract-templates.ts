import { inject, Injectable } from '@angular/core';
import { defer, forkJoin, map, type Observable, of, switchMap } from 'rxjs';

import { CONTRACT_TEMPLATE_PDF_PATH_PREFIX, GENERATED_CONTRACT_PDF_FILENAME } from '../../configs/admin-contract-templates.config';
import {
  isContractFormSections, matchesContractSectionOrder, matchesContractSectionSave, matchesContractSectionTarget,
} from '../../domain/client-contracts/contract-form-sections';
import { equalJson } from '../../domain/client-contracts/contract-template-validation';
import {
  readActiveTemplate,
  readConfiguration,
  readContractRevision,
  readDeletedFamily,
  readDeletedTemplate,
  readFamilies,
  readFamily,
  readSha,
  readStagedTemplate,
  readTemplateDownload,
  readTemplates,
} from '../../reads/client-contracts/admin-contract-templates.contract';
import { readAgreementDownload, readAgreementFilename, readAgreementReceipt, readArchivedAgreements, readContractCounterparties } from '../../reads/client-contracts/contract-agreement.contract';
import { contractFormSectionsReader } from '../../reads/client-contracts/contract-form-sections.contract';
import { readVerifiedContractPdf } from '../../reads/client-contracts/verified-contract-pdf';
import type { ContractAgreementMetadata, ContractArtifact } from '../../types/contract-agreement';
import type { ContractFormSection, ContractFormSectionContext, ContractFormSectionsState } from '../../types/contract-form-sections';
import type {
  ContractConfiguration, ContractFamily, ContractTemplate, ContractFamilyExpectation, ContractFamilyWrite, ContractTemplateUpload,
} from '../../types/contract-template';
import type { ConfigurationMode, ContractPage, ContractTemplateConfiguration } from '../../types/contract-template-configuration';
import type { CatalogContractTemplate } from '../../types/contract-pdf';
import { assertEdgeContract, readEdgeUuid } from '../../utils/edge-contract';
import { Backend } from '../backend/backend';
import { DocumentFiles } from '../document-files/document-files';
import { Platform } from '../platform/platform';

const ENDPOINT = 'admin-client-contracts';

@Injectable({ providedIn: 'root' })
export class AdminContractTemplates {
  private readonly files = inject(DocumentFiles);
  private readonly backend = inject(Backend);
  private readonly platform = inject(Platform);

  loadTemplate(template: ContractTemplate, mode: ConfigurationMode): Observable<CatalogContractTemplate> {
    return defer(() => {
      if (!this.platform.isBrowser) throw new Error('Contract templates are available in the browser.');
      return this.getConfiguration(template.template_id, mode).pipe(switchMap((revision) => {
        assertEdgeContract(revision.pdf_sha256 === template.pdf_sha256 &&
          (mode === 'catalog' || revision.family === template.family), 'template', 'matching PDF digest and generator family');
        if (revision.status === 'retired') return of({ original_filename: template.original_filename, revision });
        const request = this.getDownloadUrl(template.template_id, mode === 'generator' ? 'active_template' : 'template');
        return this.files.readPrivatePdf(request, CONTRACT_TEMPLATE_PDF_PATH_PREFIX).pipe(
          switchMap(({ blob }) => readVerifiedContractPdf(template, revision, blob)),
        );
      }));
    });
  }

  readCatalog() {
    return forkJoin({
      templates: this.backend.invokeEdgeData(ENDPOINT, { action: 'listTemplates' }, readTemplates),
      families: this.backend.invokeEdgeData(ENDPOINT, { action: 'listFamilies' }, readFamilies),
    }).pipe(map((catalog) => {
      const keys = new Set(catalog.families.map(({ family }) => family));
      const ids = new Set(catalog.families.map(({ family_id }) => family_id));
      assertEdgeContract(keys.size === catalog.families.length && ids.size === catalog.families.length &&
        catalog.templates.every(({ family }) => keys.has(family)), 'catalog', 'consistent contract families and templates');
      return catalog;
    }));
  }

  createFamily(family: string, label: string) {
    return this.writeFamily({ action: 'createFamily', family, label });
  }

  renameFamily(current: ContractFamily, label: string) {
    return this.writeFamily({
      action: 'renameFamily',
      ...this.familyExpectation(current),
      label,
    });
  }

  deleteFamily(current: ContractFamily) {
    return this.backend.invokeEdgeData(ENDPOINT, { action: 'deleteFamily', ...this.familyExpectation(current) }, readDeletedFamily).pipe(map((result) => {
      assertEdgeContract(result.family === current.family && result.family_id === current.family_id,
        'response.data', 'the deleted family instance');
      return result;
    }));
  }

  getConfiguration(templateId: string, mode: ConfigurationMode) {
    return this.backend.invokeEdgeData(ENDPOINT, { action: 'getTemplateConfiguration', template_id: templateId, mode }, readConfiguration)
      .pipe(map((row) => {
        assertEdgeContract(row.template_id === templateId &&
          (mode === 'catalog' || (row.status === 'active' && row.configuration !== null)),
        'response.data', 'the requested template configuration');
        return row;
      }));
  }

  getFormSections(target: ContractConfiguration, context: ContractFormSectionContext) {
    return defer(() => {
      const { mode, document_id } = context;
      assertEdgeContract(mode === 'edit' || ((mode === 'catalog' || mode === 'generator') && document_id === null),
        'mode', 'a section mode with its required document context');
      const read = contractFormSectionsReader(target, mode);
      return this.backend.rpc<unknown>('get_admin_contract_form_sections', {
        ...this.sectionRevisionArgs(target),
        p_mode: mode,
        p_document_id: mode === 'edit' ? readEdgeUuid(document_id, 'document_id') : null,
      }).pipe(map((value) => read(value, 'sections')));
    });
  }

  saveFormSections(target: ContractConfiguration, current: ContractFormSectionsState, sections: readonly ContractFormSection[]) {
    return defer(() => {
      assertEdgeContract(current.canEditSections && matchesContractSectionTarget(current, target) &&
        target.configuration !== null && target.status !== 'retired' && isContractFormSections(sections) &&
        matchesContractSectionOrder(sections, target.configuration.fields) &&
        (current.state === 'stale' || !equalJson(current.sections, sections)), 'sections', 'a valid section change');
      const read = contractFormSectionsReader(target, 'catalog');
      return this.backend.rpc<unknown>('save_admin_contract_form_sections', {
        ...this.sectionRevisionArgs(target),
        p_expected_sections_revision: readContractRevision(current.sectionsRevision, 'sectionsRevision'),
        p_sections: sections,
      }).pipe(map((value) => {
        const row = read(value, 'sections');
        assertEdgeContract(matchesContractSectionSave(current, sections, row), 'sections', 'the saved sections for the same configuration');
        return row;
      }));
    });
  }

  private sectionRevisionArgs(target: ContractConfiguration) {
    return {
      p_template_id: readEdgeUuid(target.template_id, 'template_id'),
      p_pdf_sha256: readSha(target.pdf_sha256, 'pdf_sha256'),
      p_expected_revision: readContractRevision(target.configuration_revision, 'configuration_revision'),
    };
  }

  saveConfiguration(target: ContractConfiguration, configuration: ContractTemplateConfiguration) {
    return this.changeConfiguration(target, { action: 'saveTemplateConfiguration', configuration });
  }

  readCopySource(target: ContractConfiguration, sourceId: string) {
    return this.getConfiguration(sourceId, 'catalog').pipe(
      map((source) => source.configuration && source.family === target.family ? source : null),
    );
  }

  copyConfiguration(target: ContractConfiguration, source: ContractConfiguration, pages: ContractPage[]) {
    return this.changeConfiguration(target, {
      action: 'copyTemplateConfiguration',
      source_template_id: source.template_id,
      source_revision: source.configuration_revision,
      pages,
    });
  }

  readCurrentRevision(revision: Pick<ContractConfiguration, 'template_id' | 'pdf_sha256'>) {
    return this.getConfiguration(revision.template_id, 'catalog').pipe(map((current) => {
      assertEdgeContract(current.pdf_sha256 === revision.pdf_sha256, 'template', 'the same document identity');
      return current;
    }));
  }

  reassignTemplate(snapshot: ContractConfiguration, target: ContractFamily) {
    return this.backend.invokeEdgeData(ENDPOINT, {
      action: 'reassignTemplate',
      ...this.revisionArgs(snapshot),
      expected_family: snapshot.family,
      target_family: target.family,
      target_family_id: target.family_id,
    }, readConfiguration).pipe(map((row) => {
      assertEdgeContract(row.template_id === snapshot.template_id && row.family === target.family &&
        row.status === 'staged' && row.pdf_sha256 === snapshot.pdf_sha256 &&
        row.configuration_revision === snapshot.configuration_revision + 1 &&
        row.configuration_updated_at === snapshot.configuration_updated_at &&
        equalJson(row.configuration, snapshot.configuration),
      'response.data', 'the reassigned template with its configuration preserved');
      return row;
    }));
  }

  upload({ family, file }: ContractTemplateUpload) {
    const body = new FormData();
    body.append('action', 'uploadTemplate');
    body.append('family', family.family);
    body.append('expected_family_id', family.family_id);
    body.append('file', file);
    return this.backend.invokeEdgeData(ENDPOINT, body, readStagedTemplate).pipe(map((result) => {
      assertEdgeContract(result.family === family.family, 'response.data.family', 'the requested family');
      return result;
    }));
  }

  approve(target: ContractConfiguration) {
    return this.backend.invokeEdgeData(ENDPOINT, {
      action: 'approveTemplate',
      ...this.revisionArgs(target),
      confirm_preview: true,
    }, readActiveTemplate).pipe(map((result) => {
      assertEdgeContract(result.template_id === target.template_id && result.family === target.family,
        'response.data', 'the approved template');
      return result;
    }));
  }

  private changeConfiguration(target: ContractConfiguration, request: object) {
    return this.backend.invokeEdgeData(ENDPOINT, { ...request, ...this.revisionArgs(target) }, readConfiguration).pipe(map((row) => {
      assertEdgeContract(row.template_id === target.template_id && row.family === target.family &&
        row.pdf_sha256 === target.pdf_sha256 && row.status === 'staged' && row.configuration !== null &&
        row.configuration_revision === target.configuration_revision + 1,
      'response.data', 'the next configuration revision');
      return row;
    }));
  }

  private revisionArgs(target: ContractConfiguration) {
    return {
      template_id: target.template_id,
      pdf_sha256: target.pdf_sha256,
      expected_revision: target.configuration_revision,
    };
  }

  deleteTemplate(templateId: string, confirmActive: boolean) {
    return this.backend.invokeEdgeData(ENDPOINT, {
      action: 'deleteTemplate',
      template_id: templateId,
      confirm_active: confirmActive,
    }, readDeletedTemplate).pipe(map((result) => {
      assertEdgeContract(result.template_id === templateId, 'response.data.template_id', 'the requested template');
      return result;
    }));
  }

  getDownloadUrl(artifactId: string, artifactType: ContractArtifact = 'template') {
    return this.backend.invokeEdgeData(ENDPOINT, {
      action: 'getDownloadUrl',
      artifact_type: artifactType,
      artifact_id: artifactId,
    }, artifactType === 'agreement' ? readAgreementDownload : readTemplateDownload);
  }

  listAgreements() {
    return this.backend.invokeEdgeData(ENDPOINT, { action: 'listAgreements' }, readArchivedAgreements);
  }

  listCounterparties() {
    return this.backend.invokeEdgeData(ENDPOINT, { action: 'listCounterparties' }, readContractCounterparties);
  }

  getAgreementFilename(partyLabel: string) {
    return this.backend.invokeEdgeData(ENDPOINT, { action: 'getAgreementFilename', party_label: partyLabel }, readAgreementFilename);
  }

  saveAgreement(pdf: Blob, metadata: ContractAgreementMetadata) {
    const body = new FormData();
    body.append('action', 'saveAgreement');
    body.append('file', pdf, GENERATED_CONTRACT_PDF_FILENAME);
    Object.entries(metadata).forEach(([key, value]) => body.append(key, value ?? ''));
    return this.backend.invokeEdgeData(ENDPOINT, body, readAgreementReceipt).pipe(map((receipt) => {
      assertEdgeContract(receipt.template_id === metadata.template_id &&
        (metadata.counterparty_id === null || receipt.counterparty_id === metadata.counterparty_id),
      'response.data', 'the registered agreement for the requested template and counterparty');
      return receipt;
    }));
  }

  private writeFamily(request: ContractFamilyWrite) {
    return this.backend.invokeEdgeData(ENDPOINT, request, readFamily).pipe(map((result) => {
      assertEdgeContract(result.family === request.family && result.label === request.label &&
        (request.action === 'createFamily' || result.family_id === request.expected_family_id),
      'response.data', 'the requested family and label');
      return result;
    }));
  }

  private familyExpectation(current: ContractFamily): ContractFamilyExpectation {
    return { family: current.family, expected_family_id: current.family_id, expected_label: current.label };
  }
}
