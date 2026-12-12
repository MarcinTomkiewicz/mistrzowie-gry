import { isContractFormSections, matchesContractSectionOrder, matchesContractSectionTarget } from '../../domain/client-contracts/contract-form-sections';
import type { ContractFormSectionMode, ContractFormSectionsState } from '../../types/contract-form-sections';
import type { ContractConfiguration } from '../../types/contract-template';
import type { EdgeReader } from '../../types/edge-contract';
import {
  assertEdgeContract, createEdgeLiteralReader, createEdgeNullableReader, readEdgeBoolean, readEdgeUuid,
} from '../../utils/edge-contract';
import { createStrictEdgeObjectReader } from '../../utils/strict-edge-contract';
import { readContractRevision, readSha } from './admin-contract-templates.contract';

const readMd5 = createEdgeNullableReader((value: unknown, path: string) => {
  assertEdgeContract(typeof value === 'string' && /^[a-f0-9]{32}$/.test(value), path, 'a lowercase MD5 digest');
  return value;
});

const readState = createStrictEdgeObjectReader({
  templateId: readEdgeUuid,
  pdfSha256: readSha,
  configurationRevision: readContractRevision,
  configurationMd5: readMd5,
  sectionsRevision: readContractRevision,
  sourceConfigurationRevision: createEdgeNullableReader(readContractRevision),
  sourceConfigurationMd5: readMd5,
  state: createEdgeLiteralReader(['absent', 'current', 'stale']),
  sections: (value: unknown, path: string) => {
    assertEdgeContract(isContractFormSections(value), path, 'contract form sections');
    return value;
  },
  canEditSections: readEdgeBoolean,
} satisfies { [Key in keyof ContractFormSectionsState]: EdgeReader<ContractFormSectionsState[Key]> });

export function contractFormSectionsReader(
  target: ContractConfiguration, mode: ContractFormSectionMode,
): EdgeReader<ContractFormSectionsState> {
  return (value, path) => {
    const row = readState(value, path);
    const { configuration, status } = target;
    const saved = configuration !== null;
    assertEdgeContract(matchesContractSectionTarget(row, target) && (row.configurationMd5 !== null) === saved &&
      (!saved || row.configurationRevision > 0), path, 'the requested configuration identity');
    assertEdgeContract((mode === 'catalog' || (saved && (status === 'active' || (mode === 'edit' && status === 'retired')))) &&
      row.canEditSections === (mode === 'catalog' && saved && status !== 'retired'), path, 'consistent section permissions');

    const { sourceConfigurationRevision, sourceConfigurationMd5, sectionsRevision, sections } = row;
    if (row.state === 'absent') {
      assertEdgeContract(sectionsRevision === 0 && sourceConfigurationRevision === null &&
        sourceConfigurationMd5 === null && !sections.length, path, 'absent section metadata');
      return row;
    }
    assertEdgeContract(configuration !== null && sectionsRevision > 0 && sourceConfigurationRevision !== null &&
      sourceConfigurationRevision > 0 && sourceConfigurationMd5 !== null, path, 'saved section metadata');
    const matches = sourceConfigurationRevision === row.configurationRevision && sourceConfigurationMd5 === row.configurationMd5;
    assertEdgeContract(row.state === 'current'
      ? matches && matchesContractSectionOrder(sections, configuration.fields)
      : mode === 'catalog' && !matches, path, 'sections consistent with their source and mode');
    return row;
  };
}
