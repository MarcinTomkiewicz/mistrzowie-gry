import { inject, Injectable } from '@angular/core';
import { defer, map, Observable } from 'rxjs';

import { COMMERCIAL_CONSTANT_RPC } from '../../configs/commercial-pages.config';
import {
  readCommercialConstantList,
  readDeletedConstant,
  readPublishedConstants,
  readSavedConstant,
  readSelectedConstantIds,
} from '../../reads/commercial-pages/commercial-constant.contract';
import type {
  CommercialConstantAdminItem,
  CommercialConstantDeleteResult,
  CommercialConstantIdRpcPayload,
  CommercialConstantSavePayload,
  CommercialConstantSaveRpcPayload,
  CommercialConstantsPublishResult,
  CommercialConstantsPublishRpcPayload,
} from '../../types/commercial-constant-admin';
import { Backend } from '../backend/backend';

@Injectable({ providedIn: 'root' })
export class CommercialConstantAdmin {
  private readonly backend = inject(Backend);

  getList(): Observable<CommercialConstantAdminItem[]> {
    return this.backend.rpc<unknown>(COMMERCIAL_CONSTANT_RPC.getAdminList).pipe(
      map(readCommercialConstantList),
    );
  }

  save(
    constantId: string | null,
    payload: CommercialConstantSavePayload,
  ): Observable<CommercialConstantAdminItem> {
    const request = {
      p_constant_id: constantId,
      p_payload: payload,
    } satisfies CommercialConstantSaveRpcPayload;

    return this.backend.rpc<unknown>(COMMERCIAL_CONSTANT_RPC.saveAdmin, request).pipe(
      map(value => readSavedConstant(value, request)),
    );
  }

  delete(constantId: string): Observable<CommercialConstantDeleteResult> {
    const request = { p_constant_id: constantId } satisfies CommercialConstantIdRpcPayload;
    return this.backend.rpc<unknown>(COMMERCIAL_CONSTANT_RPC.deleteAdmin, request).pipe(
      map(value => readDeletedConstant(value, constantId)),
    );
  }

  publish(constantIds: string[]): Observable<CommercialConstantsPublishResult> {
    return defer(() => {
      const request = {
        p_constant_ids: readSelectedConstantIds(constantIds),
      } satisfies CommercialConstantsPublishRpcPayload;

      return this.backend.rpc<unknown>(COMMERCIAL_CONSTANT_RPC.publishAdmin, request).pipe(
        map(value => readPublishedConstants(value, request.p_constant_ids)),
      );
    });
  }
}
