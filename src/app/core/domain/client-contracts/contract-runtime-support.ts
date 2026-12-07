import type { ContractCalculation, ContractTemplateConfiguration } from '../../types/contract-template-configuration.ts';
import { calculationChildren } from './contract-expression.ts';

export function supportsContractGeneration(configuration: ContractTemplateConfiguration): boolean {
  return configuration.layout === undefined &&
    configuration.placements.every(({ visibleWhen, regionId }) => visibleWhen === undefined && regionId === undefined) &&
    configuration.fields.every(({ defaultValue, rules }) => defaultValue === undefined && supportsContractCalculation(rules.calculation));
}

export function supportsContractCalculation(calculation: ContractCalculation | undefined): boolean {
  if (!calculation) return true;
  switch (calculation.kind) {
    case 'field':
    case 'constant':
    case 'lookup':
    case 'rowNumber': return true;
    case 'binary': return calculationChildren(calculation).every(supportsContractCalculation);
    default: return false;
  }
}
