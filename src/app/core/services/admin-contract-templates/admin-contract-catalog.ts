import { inject, Injectable } from '@angular/core';
import { defer, type Observable } from 'rxjs';

import { CONTRACTS_ENDPOINT } from '../../configs/admin-contract-templates.config';
import { isContractCatalogTermsRequest } from '../../domain/client-contracts/contract-catalog-request';
import { contractCatalogContextReader } from '../../reads/client-contracts/contract-catalog-context.contract';
import { readContractCatalogTerms } from '../../reads/client-contracts/contract-catalog-terms.contract';
import { readCatalogNullableId } from '../../reads/commercial-catalog/catalog-fields';
import type {
  ContractCatalogContext,
  ContractCatalogContextRequest,
} from '../../types/contract-catalog-context';
import type { ContractCatalogTermsRequest } from '../../types/contract-catalog-request';
import type { ContractCatalogTerms } from '../../types/contract-catalog-terms';
import { assertEdgeContract, readEdgeUuid } from '../../utils/edge-contract';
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

  resolveTerms(
    templateId: string,
    request: ContractCatalogTermsRequest,
  ): Observable<ContractCatalogTerms> {
    return defer(() => {
      const template = readEdgeUuid(templateId, 'templateId').toLowerCase();
      assertEdgeContract(
        isContractCatalogTermsRequest(request),
        'request',
        'a contract catalog terms request',
      );
      const { productId, dependencyFingerprint, logisticsPolicyId } = request;
      return this.backend.invokeEdgeData(
        CONTRACTS_ENDPOINT,
        { action: 'resolveCatalogTerms', template_id: template, request },
        (value, path) => {
          const terms = readContractCatalogTerms(value, path);
          const { snapshot } = terms;
          assertEdgeContract(
            snapshot.templateId === template &&
              snapshot.productId === (productId?.toLowerCase() ?? null) &&
              snapshot.dependencyFingerprint === dependencyFingerprint &&
              snapshot.logisticsPolicyId ===
                (logisticsPolicyId?.toLowerCase() ?? null),
            path,
            'terms for the requested template, product, dependencies and meal policy',
          );
          return terms;
        },
      );
    });
  }
}
