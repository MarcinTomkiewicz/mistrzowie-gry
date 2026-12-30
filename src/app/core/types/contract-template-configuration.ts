export const CONFIGURATION_MODES = ['catalog', 'generator'] as const;
export const CONTRACT_FIELD_KINDS = [
  'text',
  'multiline',
  'email',
  'date',
  'time',
  'select',
  'checkbox',
  'integer',
  'decimal',
] as const;
export const CONTRACT_CALCULATION_OPERATORS = [
  '+',
  '-',
  '*',
  '/',
  '>=',
] as const;
export const CONTRACT_CATALOG_BINDING_KINDS = {
  categoryId: 'dynamic_select',
  productId: 'dynamic_select',
  addonId: 'dynamic_select',
  priceVariantId: 'dynamic_select',
  categoryName: 'text',
  productName: 'text',
  itemName: 'text',
  descriptionText: 'text',
  settlement: 'text',
  priceType: 'text',
  priceUnit: 'text',
  billingPeriod: 'text',
  chargeMode: 'text',
  amountBasis: 'text',
  quantitySource: 'text',
  availability: 'text',
  logisticsPolicyName: 'text',
  promotionKind: 'text',
  promotionScope: 'text',
  frequencyUnit: 'text',
  cooperationMode: 'text',
  cooperationUnit: 'text',
  discountMode: 'text',
  durationMinutes: 'number',
  meetingCount: 'number',
  frequencyCount: 'number',
  frequencyInterval: 'number',
  cooperationCount: 'number',
  participantsMin: 'number',
  participantsMax: 'number',
  facilitatorsMin: 'number',
  facilitatorsMax: 'number',
  travelMinutes: 'number',
  mealDeductionPercent: 'number',
  mealDeductionAmount: 'number',
  quantity: 'number',
  includedMaxUnits: 'number',
  includedMultiplier: 'number',
  includedWorkMinutes: 'number',
  includedDiscountPercent: 'number',
  catalogAmount: 'number',
  referenceAmount: 'number',
  referenceTotal: 'number',
  baseAmount: 'number',
  amountAfterPromotion: 'number',
  totalBeforePromotion: 'number',
  totalAfterPromotion: 'number',
  promotionValue: 'number',
  promotionMonths: 'number',
  discountPercent: 'number',
  discountAmount: 'number',
  isIncluded: 'boolean',
  isClientProvided: 'boolean',
} as const;

export type ConfigurationMode = (typeof CONFIGURATION_MODES)[number];
export type ContractFieldKind = (typeof CONTRACT_FIELD_KINDS)[number];
export type ContractValue = string | number | boolean | null;
export type ContractScalars = Readonly<Record<string, ContractValue>>;
export type ContractRow = { id: string; values: ContractScalars };
export type ContractValues = Readonly<
  Record<string, ContractValue | readonly ContractRow[]>
>;
export type ContractFormSubmission = {
  values: ContractValues;
  render: ContractValues;
};
export type ContractPage = { width: number; height: number };
export type ContractFieldOption = { value: string; label: string };
export type ContractVisibility = { fieldId: string; equals: string | boolean };
type ContractCalculationOperator =
  (typeof CONTRACT_CALCULATION_OPERATORS)[number];
export type ContractCalculation =
  | { kind: 'field'; fieldId: string }
  | { kind: 'constant'; value: string }
  | {
      kind: 'binary';
      operator: ContractCalculationOperator;
      left: ContractCalculation;
      right: ContractCalculation;
    }
  | { kind: 'literal'; value: string | boolean }
  | {
      kind: 'if';
      condition: ContractVisibility;
      then: ContractCalculation;
      else: ContractCalculation;
    }
  | { kind: 'count'; groupId: string }
  | {
      kind: 'sum';
      groupId: string;
      fieldId: string;
      where?: ContractVisibility;
    }
  | { kind: 'lookup'; selectId: string; fieldId: string }
  | { kind: 'rowNumber'; selectId?: string }
  | { kind: 'concat'; parts: ContractCalculation[] };
export type ContractNumericRule =
  'minLength' | 'maxLength' | 'min' | 'max' | 'decimalPlaces';
export type ContractFieldRules = Partial<
  Record<ContractNumericRule, number>
> & { calculation?: ContractCalculation };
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
export type ContractScope = {
  fields: ContractFields;
  groups: ReadonlyMap<string, ContractFields>;
  groupId?: string;
};
export type ContractArea = {
  x: number;
  y: number;
  width: number;
  height: number;
};
export type ContractFont = {
  family: 'regular';
  sizePt: number;
  minSizePt: number;
};
export type ContractGroup = {
  id: string;
  label: string;
  minRows: number;
  maxRows: number;
};
type PlacementBase = ContractArea & {
  fieldId: string;
  page: number;
  row?: { groupId: string; index: number };
  visibleWhen?: ContractVisibility;
};
export type ContractPlacement = PlacementBase &
  (
    | { kind: 'text'; multiline: boolean; font: ContractFont }
    | { kind: 'checkbox'; optionValue: string | null }
  );
type ContractPageRepeat = { groupId: string; capacity: number };
export type ContractPageNumber = ContractArea & {
  font: ContractFont;
  color: string;
  align: 'left' | 'center' | 'right';
};
export type ContractLayout = {
  maxOutputPages: number;
  pages: {
    repeat: ContractPageRepeat | null;
    pageNumber: ContractPageNumber | null;
  }[];
};
export type ContractCatalogBinding = {
  fieldId: string;
  source: keyof typeof CONTRACT_CATALOG_BINDING_KINDS;
};
export type ContractTemplateConfiguration = {
  contractNumberFieldId?: string;
  catalogBindings?: ContractCatalogBinding[];
  pages: ContractPage[];
  fields: ContractField[];
  placements: ContractPlacement[];
  groups?: ContractGroup[];
  layout?: ContractLayout;
};
export type ConfigurationIssue =
  | { code: 'empty' }
  | { code: 'empty-repeat-page'; page: number }
  | {
      code: 'unmapped-field' | 'unmapped-option' | 'empty-options';
      fieldId: string;
    }
  | { code: 'outside-page'; fieldId: string; placementIndex: number };

export type ContractCalculationError =
  | 'calculation-unavailable'
  | 'calculation-invalid-source'
  | 'calculation-division-by-zero'
  | 'calculation-out-of-range'
  | 'calculation-precision-loss';

export type ContractScalarError = 'required' | 'email' | 'invalid';
export type ContractFieldValueError =
  | ContractScalarError
  | ContractCalculationError
  | 'calculation-condition-failed'
  | 'text-too-long';
export type ContractGroupValueError =
  'invalid-group' | 'invalid-row' | 'duplicate-row' | 'row-count';
export type ContractValueIssue =
  | {
      kind: 'field';
      fieldId: string;
      code: ContractFieldValueError;
      ordinal?: number;
    }
  | {
      kind: 'group';
      groupId: string;
      code: ContractGroupValueError | 'incomplete-row';
      ordinal?: number;
    };
export type ResolvedContractScope = {
  visible: ContractField[];
  values: Map<string, ContractValue>;
  errors: Map<string, ContractFieldValueError>;
  options: Map<string, ContractFieldOption[]>;
};
export type ResolvedContractRow = ResolvedContractScope & {
  id: string;
  ordinal: number;
  readonly complete: boolean;
};
export type ResolvedContractGroup =
  | { rows: ResolvedContractRow[]; error: null }
  | { error: ContractGroupValueError };
export type ResolvedContractValues = ResolvedContractScope & {
  groups: Map<string, ResolvedContractGroup>;
  issues: ContractValueIssue[];
};
