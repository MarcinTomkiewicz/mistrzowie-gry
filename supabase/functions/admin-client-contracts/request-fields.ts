import { CONTRACT_FAMILY_KEY } from '../../../src/app/core/configs/client-contracts.config.ts';
import { isContractCatalogTermsRequest } from '../../../src/app/core/domain/client-contracts/contract-catalog-request.ts';
import {
  isContractFamilyLabel,
  trimContractFamilyLabel,
} from '../../../src/app/core/domain/client-contracts/contract-label-validation.ts';
import { exactKeys } from '../../../src/app/core/utils/is-record.ts';
import { DocumentRequestError } from '../_shared/document-api.ts';
import { readUuid } from '../_shared/document-request.ts';

export function requireKeys(
  source: Record<string, unknown>,
  keys: readonly string[],
): void {
  if (!exactKeys(source, ['action', ...keys])) throw new DocumentRequestError();
}

export function readRevision(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new DocumentRequestError();
  }
  return value;
}

export function readFamily(value: unknown): string {
  if (typeof value !== 'string' || !CONTRACT_FAMILY_KEY.test(value)) {
    throw new DocumentRequestError();
  }
  return value;
}

export function readFamilyLabel(value: unknown): string {
  if (typeof value !== 'string') throw new DocumentRequestError();
  return readChecked(trimContractFamilyLabel(value), isContractFamilyLabel);
}

export function readChecked<T>(
  value: unknown,
  valid: (value: unknown) => value is T,
): T {
  if (!valid(value)) throw new DocumentRequestError();
  return value;
}

export function readBoolean(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new DocumentRequestError();
  return value;
}

export function readId(value: unknown): string {
  return readUuid(value).toLowerCase();
}

function readContextId(value: unknown): string {
  if (typeof value !== 'string' || value !== value.trim())
    throw new DocumentRequestError();
  return readId(value);
}

export function readCatalogContextArgs(source: Record<string, unknown>) {
  requireKeys(source, ['template_id', 'product_id']);
  return {
    p_template_id: readContextId(source['template_id']),
    p_product_id:
      source['product_id'] === null
        ? null
        : readContextId(source['product_id']),
  };
}

export function readCatalogTermsArgs(source: Record<string, unknown>) {
  requireKeys(source, ['template_id', 'request']);
  return {
    p_template_id: readContextId(source['template_id']),
    p_request: readChecked(source['request'], isContractCatalogTermsRequest),
  };
}
