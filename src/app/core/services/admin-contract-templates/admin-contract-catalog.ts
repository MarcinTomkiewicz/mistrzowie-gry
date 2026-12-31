import { inject, Injectable } from '@angular/core';
import { defer, type Observable } from 'rxjs';

import { CONTRACTS_ENDPOINT } from '../../configs/admin-contract-templates.config';
import { contractCatalogContextReader } from '../../reads/client-contracts/contract-catalog-context.contract';
import { readCatalogNullableId } from '../../reads/commercial-catalog/catalog-fields';
import type {
  ContractCatalogContext,
  ContractCatalogContextRequest,
} from '../../types/contract-catalog-context';
import { readEdgeUuid } from '../../utils/edge-contract';
import { Backend } from '../backend/backend';

@Injectable({ providedIn: 'root' })
export class AdminContractCatalog {
  private readonly backend = inject(Backend);

  getContext(
    templateId: string,
    productId: string | null,
  ): Observable<ContractCatalogContext> {
    return defer(() => {
      const request: ContractCatalogContextRequest = {
        template_id: readEdgeUuid(templateId, 'templateId').toLowerCase(),
        product_id: readCatalogNullableId(
          typeof productId === 'string' ? productId.toLowerCase() : productId,
          'productId',
        ),
      };
      return this.backend.invokeEdgeData(
        CONTRACTS_ENDPOINT,
        { action: 'getCatalogContext', ...request },
        contractCatalogContextReader(request),
      );
    });
  }
}
