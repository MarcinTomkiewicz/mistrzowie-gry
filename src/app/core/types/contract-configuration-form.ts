import type { createContractConfigurationForm } from '../factories/contract-configuration-form.factory';

export type ContractConfigurationForm = ReturnType<
  typeof createContractConfigurationForm
>;
export type ContractGroupForm =
  ContractConfigurationForm['controls']['groups']['controls'][number];
export type ContractPlacementForm =
  ContractConfigurationForm['controls']['placements']['controls'][number];
