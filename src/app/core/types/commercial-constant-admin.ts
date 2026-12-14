const constantToken = '[a-z][a-z0-9]*(-[a-z0-9]+)*';
export const COMMERCIAL_CONSTANT_TOKEN_PATTERN = new RegExp(`^${constantToken}$`);
export const COMMERCIAL_NESTED_TOKEN_PATTERN = new RegExp(`\\[${constantToken}\\]`);

export const COMMERCIAL_CONSTANT_VALUE_TYPES = ['duration', 'integer', 'text'] as const;
export type CommercialConstantValueType = typeof COMMERCIAL_CONSTANT_VALUE_TYPES[number];
export type CommercialConstantValue = string | number;

export type CommercialConstantUsage = {
  draftPageCount: number;
  publishedPageCount: number;
  draftSharedCount: number;
  publishedSharedCount: number;
  catalogDraftUsed: boolean;
  catalogPublishedUsed: boolean;
  used: boolean;
};

type CommercialConstantAdminItemBase<
  TValueType extends CommercialConstantValueType,
  TValue extends CommercialConstantValue,
> = {
  id: string;
  token: string;
  syntax: string;
  label: string;
  valueType: TValueType;
  draftValue: TValue;
  publishedValue: TValue | null;
  hasDraftChanges: boolean;
  isPublished: boolean;
  draftUpdatedAt: string;
  draftUpdatedBy: string | null;
  publishedAt: string | null;
  publishedBy: string | null;
  usage: CommercialConstantUsage;
  canChangeIdentity: boolean;
  canDelete: boolean;
};

export type CommercialConstantAdminItem =
  | CommercialConstantAdminItemBase<'duration', number>
  | CommercialConstantAdminItemBase<'integer', number>
  | CommercialConstantAdminItemBase<'text', string>;

export type CommercialConstantSavePayload = {
  token: string;
  label: string;
} & (
  | { valueType: 'duration' | 'integer'; value: number }
  | { valueType: 'text'; value: string }
);

export type CommercialConstantDeleteResult = {
  deleted: true;
  id: string;
  token: string;
};

export type CommercialConstantsPublishResult = {
  changed: boolean;
  changedConstantIds: string[];
  affectedDocumentIds: string[];
};

export type CommercialConstantSaveRpcPayload = {
  p_constant_id: string | null;
  p_payload: CommercialConstantSavePayload;
};

export type CommercialConstantIdRpcPayload = {
  p_constant_id: string;
};

export type CommercialConstantsPublishRpcPayload = {
  p_constant_ids: string[];
};
