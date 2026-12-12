import { CONFIGURATION_LIMITS, CONTRACT_FIELD_ID } from '../../configs/client-contracts.config.ts';
import type { ContractFormSection, ContractFormSectionsState } from '../../types/contract-form-sections.ts';
import type { ContractConfiguration } from '../../types/contract-template.ts';
import type { ContractField } from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { equalJson, isContractFamilyLabel } from './contract-template-validation.ts';

const forbiddenPunctuation = /[\u2010-\u2015\u2212\u2018-\u201f\u00ab\u00bb\u2039\u203a\u2026]/u;

export function isContractSectionTitle(value: unknown): value is string {
  return isContractFamilyLabel(value) && !forbiddenPunctuation.test(value);
}

export function isContractFormSections(value: unknown): value is ContractFormSection[] {
  if (!Array.isArray(value) || value.length > CONFIGURATION_LIMITS.fields) return false;
  const starts = new Set<string>();
  for (const section of value) {
    if (!isRecord(section) || !exactKeys(section, ['startFieldId', 'title'])) return false;
    const { startFieldId, title } = section;
    if (typeof startFieldId !== 'string' || !CONTRACT_FIELD_ID.test(startFieldId) ||
      starts.has(startFieldId) || !isContractSectionTitle(title)) return false;
    starts.add(startFieldId);
  }
  return true;
}

export function matchesContractSectionOrder(sections: readonly ContractFormSection[], fields: readonly ContractField[]): boolean {
  if (!sections.length) return true;
  let next = 0;
  let startRequired = true;
  for (const field of fields) {
    if (field.groupId !== undefined) {
      startRequired = true;
      continue;
    }
    if (field.id === sections[next]?.startFieldId) next++;
    else if (startRequired) return false;
    startRequired = false;
  }
  return next === sections.length;
}

export function matchesContractSectionTarget(state: ContractFormSectionsState, target: ContractConfiguration): boolean {
  return state.templateId === target.template_id && state.pdfSha256 === target.pdf_sha256 &&
    state.configurationRevision === target.configuration_revision;
}

export function sameContractSectionSource(left: ContractFormSectionsState, right: ContractFormSectionsState): boolean {
  return left.templateId === right.templateId && left.pdfSha256 === right.pdfSha256 &&
    left.configurationRevision === right.configurationRevision && left.configurationMd5 === right.configurationMd5;
}

export function matchesContractSectionSave(
  previous: ContractFormSectionsState, sent: readonly ContractFormSection[], result: ContractFormSectionsState,
): boolean {
  return result.state === 'current' && sameContractSectionSource(previous, result) &&
    result.sectionsRevision === previous.sectionsRevision + 1 && equalJson(result.sections, sent);
}
