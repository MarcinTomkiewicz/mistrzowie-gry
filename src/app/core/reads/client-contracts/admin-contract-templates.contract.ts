import { CONTRACT_TEMPLATE_PDF_PATH_PREFIX } from '../../configs/admin-contract-templates.config';
import {
  CONTRACT_FAMILY_KEY,
  CONTRACT_PDF_SHA256,
} from '../../configs/client-contracts.config';
import {
  isContractConfiguration,
  isContractFamilyLabel,
} from '../../domain/client-contracts/contract-template-validation';
import {
  CONTRACT_FAMILY_DELETE_BLOCKERS,
  CONTRACT_TEMPLATE_STATUSES,
  type ContractConfiguration,
  type ContractFamily,
  type ContractTemplate,
  type ContractTemplateStatus,
} from '../../types/contract-template';
import type { ContractTemplateConfiguration } from '../../types/contract-template-configuration';
import type { EdgeReader } from '../../types/edge-contract';
import {
  assertEdgeContract,
  createEdgeArrayReader,
  createEdgeLiteralReader,
  readEdgeBoolean,
  readEdgeNonBlankString,
  readEdgeNullableTimestamp,
  readEdgePositiveInteger,
  readEdgeTimestamp,
  readEdgeUuid,
} from '../../utils/edge-contract';
import { parsePrivatePdfUrl } from '../../utils/private-pdf';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';

const templateIdentity = {
  template_id: readEdgeUuid,
  family: readFamilyKey,
} satisfies {
  [Key in 'template_id' | 'family']: EdgeReader<ContractTemplate[Key]>;
};
const readStatus = createEdgeLiteralReader(CONTRACT_TEMPLATE_STATUSES);

const readTemplate = createStrictEdgeObjectReader({
  ...templateIdentity,
  status: readStatus,
  original_filename: readEdgeNonBlankString,
  pdf_sha256: readSha,
  size_bytes: readEdgePositiveInteger,
  created_at: readEdgeTimestamp,
  approved_at: readEdgeNullableTimestamp,
  can_delete: readEdgeBoolean,
} satisfies {
  [Key in keyof ContractTemplate]: EdgeReader<ContractTemplate[Key]>;
});

const familyIdentity = {
  family: readFamilyKey,
  family_id: readEdgeUuid,
} satisfies {
  [Key in 'family' | 'family_id']: EdgeReader<ContractFamily[Key]>;
};
const readFamilyRecord = createStrictEdgeObjectReader({
  ...familyIdentity,
  label: (value: unknown, path: string): string => {
    assertEdgeContract(
      isContractFamilyLabel(value),
      path,
      'a valid contract family label',
    );
    return value;
  },
  created_at: readEdgeTimestamp,
  can_delete: readEdgeBoolean,
  delete_blockers: createEdgeArrayReader(
    createEdgeLiteralReader(CONTRACT_FAMILY_DELETE_BLOCKERS),
  ),
} satisfies { [Key in keyof ContractFamily]: EdgeReader<ContractFamily[Key]> });
const readConfigurationRow = createStrictEdgeObjectReader({
  ...templateIdentity,
  status: readStatus,
  pdf_sha256: readSha,
  configuration_revision: readContractRevision,
  configuration: (
    value: unknown,
    path: string,
  ): ContractTemplateConfiguration | null => {
    assertEdgeContract(
      value === null || isContractConfiguration(value),
      path,
      'a canonical configuration or null',
    );
    return value;
  },
  configuration_updated_at: readEdgeNullableTimestamp,
} satisfies {
  [Key in keyof ContractConfiguration]: EdgeReader<ContractConfiguration[Key]>;
});

export const readFamilies = createEdgeArrayReader(readFamily);
export const readDeletedFamily = createStrictEdgeObjectReader(familyIdentity);

export function readContractRevision(value: unknown, path: string): number {
  assertEdgeContract(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0,
    path,
    'a non-negative safe revision',
  );
  return value;
}

export function readConfiguration(
  value: unknown,
  path: string,
): ContractConfiguration {
  const row = readConfigurationRow(value, path);
  assertEdgeContract(
    row.configuration === null
      ? row.configuration_updated_at === null
      : row.configuration_revision > 0 && row.configuration_updated_at !== null,
    path,
    'consistent configuration and revision',
  );
  return row;
}

export const readTemplates = createEdgeArrayReader(readTemplate);
export const readStagedTemplate = readTemplateState('staged');
export const readActiveTemplate = readTemplateState('active');
export const readDeletedTemplate = createStrictEdgeObjectReader({
  template_id: readEdgeUuid,
});
export const readTemplateDownload = createStrictEdgeObjectReader({
  url: readSignedTemplateUrl,
  filename: readEdgeNonBlankString,
});

function readTemplateState<T extends ContractTemplateStatus>(status: T) {
  return createStrictEdgeObjectReader({
    ...templateIdentity,
    status: createEdgeLiteralReader([status]),
  });
}

export function readFamily(value: unknown, path: string): ContractFamily {
  const row = readFamilyRecord(value, path);
  const blockers = row.delete_blockers;
  assertEdgeContract(
    row.can_delete === (blockers.length === 0) &&
      blockers.every(
        (code, index) =>
          index === 0 ||
          CONTRACT_FAMILY_DELETE_BLOCKERS.indexOf(code) >
            CONTRACT_FAMILY_DELETE_BLOCKERS.indexOf(blockers[index - 1]),
      ),
    path,
    'consistent family deletion availability and ordered blocker codes',
  );
  return row;
}

export function readSignedTemplateUrl(value: unknown, path: string): string {
  const url = parsePrivatePdfUrl(
    readEdgeNonBlankString(value, path),
    CONTRACT_TEMPLATE_PDF_PATH_PREFIX,
  );
  assertEdgeContract(url !== null, path, 'a signed template URL');
  return url.href;
}

export function readFamilyKey(value: unknown, path: string): string {
  assertEdgeContract(
    typeof value === 'string' && CONTRACT_FAMILY_KEY.test(value),
    path,
    'a contract family key',
  );
  return value;
}

export function readSha(value: unknown, path: string): string {
  assertEdgeContract(
    typeof value === 'string' && CONTRACT_PDF_SHA256.test(value),
    path,
    'a lowercase SHA-256 digest',
  );
  return value;
}
