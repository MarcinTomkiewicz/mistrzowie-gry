import { CONFIGURATION_LIMITS } from '../../configs/client-contracts.config.ts';
import type {
  ContractField,
  ContractPage,
  ContractPlacement,
  ContractTemplateConfiguration,
} from '../../types/contract-template-configuration.ts';
import { exactKeys, isRecord } from '../../utils/is-record.ts';
import { isContractCatalogBindingList } from './contract-catalog-binding-validation.ts';
import { getConfigurationIssues } from './contract-configuration-completeness.ts';
import {
  isContractFieldList,
  isContractGroup,
} from './contract-template-field-validation.ts';
import { isContractPlacementList } from './contract-pdf-placement-validation.ts';
import { isContractPages } from './contract-shape.ts';

export { equalJson } from '../../utils/equal-json.ts';
export { getConfigurationIssues, isContractPages };
export {
  hasContiguousContractGroups,
  hasValidFieldReferences,
} from './contract-template-field-validation.ts';
export {
  isContractFamilyLabel,
  isContractLabel,
  trimContractFamilyLabel,
} from './contract-label-validation.ts';
export { matchesPlacementField } from './contract-pdf-placement-validation.ts';

/** Drafts can be structurally valid with missing mappings or empty pages. */
export function isContractConfiguration(
  value: unknown,
): value is ContractTemplateConfiguration {
  if (
    !isRecord(value) ||
    !exactKeys(
      value,
      ['pages', 'fields', 'placements'],
      ['groups', 'layout', 'contractNumberFieldId', 'catalogBindings'],
    )
  )
    return false;
  const { pages, fields, placements, layout } = value;
  const groups = Object.hasOwn(value, 'groups') ? value['groups'] : [];
  if (
    !isContractPages(pages) ||
    !Array.isArray(groups) ||
    groups.length > CONFIGURATION_LIMITS.groups ||
    !groups.every(isContractGroup) ||
    !isContractFieldList(fields, groups) ||
    (Object.hasOwn(value, 'layout') && layout === undefined)
  )
    return false;

  const groupsById = new Map(groups.map((group) => [group.id, group]));
  const fieldsById = new Map(fields.map((field) => [field.id, field]));
  if (
    groupsById.size !== groups.length ||
    fieldsById.size !== fields.length ||
    fields.some(({ id }) => groupsById.has(id)) ||
    (Object.hasOwn(value, 'catalogBindings') &&
      !isContractCatalogBindingList(value['catalogBindings'], fieldsById)) ||
    !isContractPlacementList(placements, fieldsById, groupsById, pages, layout)
  )
    return false;

  if (Object.hasOwn(value, 'contractNumberFieldId')) {
    const id = value['contractNumberFieldId'];
    const field = typeof id === 'string' && fieldsById.get(id);
    if (!field || !isContractNumberField(field, placements)) return false;
  }
  return (
    new TextEncoder().encode(JSON.stringify(value)).byteLength <=
    CONFIGURATION_LIMITS.bytes
  );
}

export function isContractNumberField(
  field: ContractField,
  placements: readonly ContractPlacement[],
): boolean {
  return (
    field.groupId === undefined &&
    field.kind === 'text' &&
    field.required &&
    !field.formOnly &&
    field.visibleWhen === null &&
    field.defaultValue === undefined &&
    field.optionsFrom === undefined &&
    !field.options.length &&
    !Object.keys(field.rules).length &&
    placements.every(
      (placement) =>
        placement.fieldId !== field.id ||
        (placement.kind === 'text' &&
          !placement.multiline &&
          !placement.row &&
          !placement.visibleWhen),
    )
  );
}

/** The source PDF must match the configured dimensions in page order. */
export function hasCompleteConfiguration(
  config: ContractTemplateConfiguration | null,
  pages: readonly ContractPage[],
): config is ContractTemplateConfiguration {
  return (
    isContractConfiguration(config) &&
    getConfigurationIssues(config).length === 0 &&
    config.pages.length === pages.length &&
    config.pages.every(
      (page, index) =>
        page.width === pages[index].width &&
        page.height === pages[index].height,
    )
  );
}
