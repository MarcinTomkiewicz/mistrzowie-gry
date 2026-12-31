import type { createContractConfigurationForm } from '../factories/contract-configuration-form.factory';
import type { createContractFieldForm } from '../factories/contract-field-form.factory';
import type {
  ContractField,
  ContractPlacement,
} from './contract-template-configuration';

export type ContractFieldForm = ReturnType<typeof createContractFieldForm>;
export type ContractFieldIndex = ReadonlyMap<
  string,
  { field: ContractField; label: string; position: number }
>;
export type ContractPlacementPage<TRow> = {
  number: number;
  general: TRow[];
  positions: Map<
    string,
    NonNullable<ContractPlacement['row']> & { key: string; rows: TRow[] }
  >;
  count: number;
};
export type ContractConfigurationForm = ReturnType<
  typeof createContractConfigurationForm
>;
export type ContractGroupForm =
  ContractConfigurationForm['controls']['groups']['controls'][number];
export type ContractPlacementForm =
  ContractConfigurationForm['controls']['placements']['controls'][number];
