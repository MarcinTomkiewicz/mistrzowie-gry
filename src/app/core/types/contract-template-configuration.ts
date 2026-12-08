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
export type ContractScalars = Readonly<Record<string, ContractValue>>;
export type ContractRow = { id: string; values: ContractScalars };
export type ContractValues = Readonly<Record<string, ContractValue | readonly ContractRow[]>>;
export type ContractPage = { width: number; height: number };
export type ContractFieldOption = { value: string; label: string };
export type ContractVisibility = { fieldId: string; equals: string | boolean };
export type ContractCalculationOperator = typeof CONTRACT_CALCULATION_OPERATORS[number];
export type ContractCalculation =
  | { kind: 'field'; fieldId: string }
  | { kind: 'constant'; value: string }
  | { kind: 'binary'; operator: ContractCalculationOperator; left: ContractCalculation; right: ContractCalculation }
  | { kind: 'literal'; value: string | boolean }
  | { kind: 'if'; condition: ContractVisibility; then: ContractCalculation; else: ContractCalculation }
  | { kind: 'count'; groupId: string }
  | { kind: 'sum'; groupId: string; fieldId: string; where?: ContractVisibility }
  | { kind: 'lookup'; selectId: string; fieldId: string }
  | { kind: 'rowNumber'; selectId?: string }
  | { kind: 'concat'; parts: ContractCalculation[] };
export type ContractNumericRule = 'minLength' | 'maxLength' | 'min' | 'max' | 'decimalPlaces';
export type ContractFieldRules = Partial<Record<ContractNumericRule, number>> & { calculation?: ContractCalculation };
export type ContractField = {
  id: string;
  label: string;
  kind: ContractFieldKind;
  required: boolean;
  formOnly?: boolean;
  groupId?: string;
  defaultValue?: Exclude<ContractValue, null>;
  optionsFrom?: { groupId: string; labelFieldId: string };
  options: ContractFieldOption[];
  visibleWhen: ContractVisibility | null;
  rules: ContractFieldRules;
};
type ContractFields = ReadonlyMap<string, ContractField>;
export type ContractScope = { fields: ContractFields; groups: ReadonlyMap<string, ContractFields>; groupId?: string };
export type ContractArea = { x: number; y: number; width: number; height: number };
export type ContractFont = { family: 'regular'; sizePt: number; minSizePt: number };
export type ContractGroup = { id: string; label: string; minRows: number; maxRows: number };
type PlacementBase = ContractArea & {
  fieldId: string;
  page: number;
  row?: { groupId: string; index: number };
  regionId?: string;
  visibleWhen?: ContractVisibility;
};
export type ContractPlacement = PlacementBase & (
  | { kind: 'text'; multiline: boolean; font: ContractFont }
  | { kind: 'checkbox'; optionValue: string | null }
);
type ContractLayoutBlockBase = { id: string; bottom: number; breakBefore: boolean };
export type ContractRepeatBlock = ContractLayoutBlockBase & {
  kind: 'repeat';
  groupId: string;
  x: number;
  columns: number[];
  headerHeight: number;
  rowHeight: number;
  minPrintedRows: number;
};
export type ContractLayout = {
  maxOutputPages: number;
  pages: {
    bodyBottom: number;
    bodyTop: number;
    pageNumber: (ContractArea & { font: ContractFont; color: string; align: 'left' | 'center' | 'right' }) | null;
    blocks: (ContractRepeatBlock | (ContractLayoutBlockBase & { kind: 'static' }))[];
  }[];
};
export type ContractTemplateConfiguration = {
  pages: ContractPage[];
  fields: ContractField[];
  placements: ContractPlacement[];
  groups?: ContractGroup[];
  layout?: ContractLayout;
};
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

export type ContractScalarError = 'required' | 'email' | 'invalid';
export type ContractFieldValueError = ContractScalarError | ContractCalculationError;
export type ContractGroupValueError = 'invalid-group' | 'invalid-row' | 'duplicate-row' | 'row-count';
export type ContractValueIssue =
  | { kind: 'field'; fieldId: string; code: ContractFieldValueError; ordinal?: number }
  | { kind: 'group'; groupId: string; code: ContractGroupValueError };
export type ResolvedContractScope = {
  visible: ContractField[];
  values: Map<string, ContractValue>;
  errors: Map<string, ContractFieldValueError>;
  options: Map<string, ContractFieldOption[]>;
};
export type ResolvedContractRow = ResolvedContractScope & { id: string; ordinal: number; readonly complete: boolean };
export type ResolvedContractGroup =
  | { rows: ResolvedContractRow[]; error: null }
  | { error: ContractGroupValueError };
export type ResolvedContractValues = ResolvedContractScope & {
  groups: Map<string, ResolvedContractGroup>;
  issues: ContractValueIssue[];
};
