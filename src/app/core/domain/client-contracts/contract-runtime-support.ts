import type { ContractTemplateConfiguration } from '../../types/contract-template-configuration.ts';

export function supportsContractGeneration(configuration: ContractTemplateConfiguration): boolean {
  return configuration.layout === undefined && configuration.placements.every(({ regionId }) => regionId === undefined);
}
