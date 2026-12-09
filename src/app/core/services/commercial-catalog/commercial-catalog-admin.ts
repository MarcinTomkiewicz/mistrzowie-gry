import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';

import { readCatalogContext, readCatalogState } from '../../reads/commercial-catalog/commercial-catalog.contract';
import type { CatalogContextRequest, CatalogDocument } from '../../types/commercial-catalog';
import { Backend } from '../backend/backend';

@Injectable({ providedIn: 'root' })
export class CommercialCatalogAdmin {
  private readonly backend = inject(Backend);

  get() {
    return this.backend.rpc<unknown>('get_admin_commercial_catalog').pipe(
      map((response) => readCatalogState(response, 'catalog')),
    );
  }

  save(expectedRevision: number, draft: CatalogDocument) {
    return this.backend.rpc<unknown>('save_admin_commercial_catalog_draft', {
      p_expected_revision: expectedRevision,
      p_document: draft,
    }).pipe(map((response) => readCatalogState(response, 'catalog')));
  }

  resolve(request: CatalogContextRequest) {
    return this.backend.rpc<unknown>('resolve_admin_commercial_catalog', {
      p_category_id: request.categoryId,
      p_product_id: request.productId,
      p_state: request.state,
    }).pipe(map((response) => readCatalogContext(response, 'catalogContext')));
  }
}
