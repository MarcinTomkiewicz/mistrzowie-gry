import type { ContractCatalogContext } from '../../types/contract-catalog-context';
import type {
  ContractPdfFieldError,
  ContractPdfFillResult,
  VerifiedContractTemplate,
} from '../../types/contract-pdf';
import type { ContractGenerationState } from '../../types/contract-preparation-state';
import type {
  ContractFormSubmission,
  ContractTemplateConfiguration,
  ContractValueIssue,
} from '../../types/contract-template-configuration';
import { isContractLabel } from './contract-template-validation';

function labelGenerationIssues<
  T extends ContractValueIssue | ContractPdfFieldError,
>(issues: readonly T[], config: ContractTemplateConfiguration | null) {
  if (!config) return null;
  const fields = new Map(config.fields.map(({ id, label }) => [id, label]));
  const groups = new Map(config.groups?.map(({ id, label }) => [id, label]));
  const labelled: (T & { label: string })[] = [];
  for (const issue of issues) {
    const label =
      'fieldId' in issue
        ? fields.get(issue.fieldId)
        : groups.get(issue.groupId);
    if (!isContractLabel(label)) return null;
    labelled.push({ ...issue, label });
  }
  return labelled;
}

export function contractGenerationResult(
  result: ContractPdfFillResult,
  snapshot: VerifiedContractTemplate,
  submission: ContractFormSubmission,
  context: ContractCatalogContext | null,
): ContractGenerationState | null {
  if (result.status === 'missing-data' || result.status === 'invalid-layout')
    return result;
  if (result.status === 'invalid-values') {
    const issues = labelGenerationIssues(
      result.issues,
      snapshot.revision.configuration,
    );
    return issues && { status: result.status, issues };
  }
  if (result.status === 'invalid-fields') {
    const errors = labelGenerationIssues(
      result.errors,
      snapshot.revision.configuration,
    );
    return errors && { status: result.status, errors };
  }
  return { ...result, snapshot, ...submission, context };
}
