import type { ContractSectionError } from '../../../core/types/contract-form-sections';
import { EdgeFunctionError } from '../../../core/types/edge-function-error';
import { RpcError } from '../../../core/types/rpc-error';
import { mapAuthError } from '../../../core/utils/auth-error';
import { edgeAccessErrorKey } from '../../../core/utils/edge-function-error-mapping';

export function contractSectionError(error: unknown): ContractSectionError {
  if (error instanceof RpcError) {
    switch (error.code) {
      case '40001': return 'concurrentModification';
      case '42501': return 'accessDenied';
      case 'P0002': return 'templateNotFound';
      case '22023':
      case '23514': return 'rejected';
      case '55000': return 'invalidMetadata';
      case 'PGRST301':
      case 'PGRST302':
      case 'PGRST303': return 'sessionExpired';
    }
  }
  if (error instanceof EdgeFunctionError && error.code === 'EDGE_INVALID_SUCCESS_RESPONSE') return 'invalidResponse';
  if (mapAuthError(error).code === 'session_not_found') return 'sessionExpired';
  return edgeAccessErrorKey(error) ?? 'readFailed';
}
