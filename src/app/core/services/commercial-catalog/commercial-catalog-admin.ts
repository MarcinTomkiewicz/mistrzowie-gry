import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';

import { readCatalogContext, readCatalogState } from '../../reads/commercial-catalog/commercial-catalog.contract';
import { readCatalogMealCalculation } from '../../reads/commercial-catalog/catalog-policies.contract';
import { readPublicationPlan, readPublicationResult } from '../../reads/commercial-catalog/catalog-publication.contract';
import type { CatalogPublicationPage } from '../../types/catalog-publication';
import type { CatalogContextRequest, CatalogDocument, CatalogMealRequest } from '../../types/commercial-catalog';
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

  preview(expectedRevision: number, selection: CatalogPublicationPage[]) {
    return this.backend.rpc<unknown>('preview_admin_commercial_catalog', {
      p_expected_revision: expectedRevision,
      p_selection: selection,
    }).pipe(map((response) => readPublicationPlan(response, expectedRevision, selection)));
  }

  publish(expectedRevision: number, selection: CatalogPublicationPage[], expectedFingerprint: string) {
    return this.backend.rpc<unknown>('publish_admin_commercial_catalog', {
      p_expected_revision: expectedRevision,
      p_selection: selection,
      p_expected_fingerprint: expectedFingerprint,
    }).pipe(map((response) => readPublicationResult(response, expectedRevision, selection)));
  }

  calculateMealAllowance(request: CatalogMealRequest) {
    return this.backend.rpc<unknown>('calculate_admin_commercial_catalog_meal_allowance', {
      p_state: request.state,
      p_policy_id: request.policyId,
      p_purpose: request.purpose,
      p_facts: request.facts,
    }).pipe(map((response) => readCatalogMealCalculation(response, 'mealCalculation', request)));
  }

  resolve(request: CatalogContextRequest) {
    return this.backend.rpc<unknown>('resolve_admin_commercial_catalog', {
      p_category_id: request.categoryId,
      p_product_id: request.productId,
      p_state: request.state,
    }).pipe(map((response) => readCatalogContext(response, 'catalogContext')));
  }
}
