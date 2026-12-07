export const CONTRACT_FAMILY_DELETE_BLOCKERS = [
  'TEMPLATE_REFERENCES', 'UPLOAD_PATH_HISTORY', 'AUDIT_HISTORY', 'AGREEMENT_REFERENCES', 'STORAGE_OBJECTS',
] as const;
export const CONFIGURATION_MODES = ['catalog', 'generator'] as const;
export const CONTRACT_FIELD_KINDS = ['text', 'multiline', 'email', 'date', 'select', 'checkbox', 'integer', 'decimal'] as const;
export const CONTRACT_CALCULATION_OPERATORS = ['+', '-', '*', '/'] as const;

export type ConfigurationMode = typeof CONFIGURATION_MODES[number];
export type ContractFamilyDeleteBlocker = typeof CONTRACT_FAMILY_DELETE_BLOCKERS[number];
export type ContractFieldKind = typeof CONTRACT_FIELD_KINDS[number];
export type ContractValue = string | number | boolean | null;
export type ContractValues = Readonly<Record<string, ContractValue>>;
export type ContractPage = { width: number; height: number };
export type ContractFieldOption = { value: string; label: string };
export type ContractVisibility = { fieldId: string; equals: string | boolean };
export type ContractCalculationOperator = typeof CONTRACT_CALCULATION_OPERATORS[number];
export type ContractCalculation =
  | { kind: 'field'; fieldId: string }
  | { kind: 'constant'; value: string }
  | { kind: 'binary'; operator: ContractCalculationOperator; left: ContractCalculation; right: ContractCalculation };
export type ContractNumericRule = 'minLength' | 'maxLength' | 'min' | 'max' | 'decimalPlaces';
export type ContractFieldRules = Partial<Record<ContractNumericRule, number>> & { calculation?: ContractCalculation };
export type ContractField = {
  id: string;
  label: string;
  kind: ContractFieldKind;
  required: boolean;
  formOnly?: boolean;
  options: ContractFieldOption[];
  visibleWhen: ContractVisibility | null;
  rules: ContractFieldRules;
};
export type ContractArea = { x: number; y: number; width: number; height: number };
type PlacementBase = ContractArea & { fieldId: string; page: number };
export type ContractPlacement = PlacementBase & (
  | { kind: 'text'; multiline: boolean; font: { family: 'regular'; sizePt: number; minSizePt: number } }
  | { kind: 'checkbox'; optionValue: string | null }
);
export type ContractTemplateConfiguration = { pages: ContractPage[]; fields: ContractField[]; placements: ContractPlacement[] };
export type ConfigurationIssue =
  | { code: 'empty' }
  | { code: 'unmapped-field' | 'unmapped-option' | 'empty-options'; fieldId: string }
  | { code: 'outside-page'; fieldId: string; placementIndex: number };

export type ContractCalculationError =
  | 'calculation-unavailable'
  | 'calculation-invalid-source'
  | 'calculation-division-by-zero'
  | 'calculation-out-of-range'
  | 'calculation-precision-loss';
