import { computed, inject, Injectable, signal } from '@angular/core';
import { defer, EMPTY, finalize, map, type Observable, switchMap, tap } from 'rxjs';

import type { IEventCoreListItem } from '../../../../core/interfaces/i-event-admin';
import { readAdminEventCoreRows } from '../../../../core/reads/events/admin-event-core-disposition-read';
import { Auth } from '../../../../core/services/auth/auth';
import { EventAdmin } from '../../../../core/services/event-admin/event-admin';
import { assertEdgeContract } from '../../../../core/utils/edge-contract';
import type { EventCoreListRow } from '../../../../core/utils/event-admin-list';
import { isDefiniteEventAdminRpcRejection } from '../event-admin-errors';

type CoreActivationContext = {
  coreId: string;
  isActive: boolean;
  actorId: string;
  phase: 'readback' | 'refresh';
};

export type EventCoreListRead = {
  rows: EventCoreListRow[];
  confirmedActive: boolean | null;
};

@Injectable()
export class EventCoreActivationController {
  private readonly admin = inject(EventAdmin);
  private readonly auth = inject(Auth);
  private readonly pending = signal<CoreActivationContext | null>(null);
  private readonly changing = signal(false);
  private readonly failure = signal<{ actorId: string; error: unknown } | null>(null);

  readonly pendingActivation = this.pending.asReadonly();
  readonly busy = this.changing.asReadonly();
  readonly error = computed(() => {
    const failure = this.failure();
    return failure && this.isActor(failure.actorId) ? failure.error : null;
  });
  readonly canEndReadback = computed(() => {
    const pending = this.pending();
    return pending?.phase === 'readback' && !this.busy() && this.isActor(pending.actorId);
  });

  setCoreActive(core: IEventCoreListItem, isActive: boolean, includeArchived: boolean): Observable<EventCoreListRead> {
    return defer(() => {
      const actorId = this.auth.userId();
      if (!actorId || !this.isActor(actorId) || this.busy() || this.pending() || core.archived) return EMPTY;
      this.failure.set(null);
      this.pending.set({ coreId: core.id, isActive, actorId, phase: 'readback' });
      this.changing.set(true);
      return this.admin.setCoreActive(core.id, isActive).pipe(
        tap({
          error: (error: unknown) => {
            this.failure.set({ actorId, error });
            if (isDefiniteEventAdminRpcRejection(error)) this.pending.set(null);
          },
        }),
        switchMap(() => this.readCores(includeArchived)),
        finalize(() => this.changing.set(false)),
      );
    });
  }

  readCores(includeArchived: boolean): Observable<EventCoreListRead> {
    const pending = this.pending();
    this.failure.set(null);
    return readAdminEventCoreRows(this.admin, includeArchived).pipe(
      map(rows => {
        if (!pending) return { rows, confirmedActive: null };
        assertEdgeContract(this.pending() === pending && this.isActor(pending.actorId),
          'eventCore.activation.actor', 'the retained operation and the same authorized administrator');
        if (pending.phase === 'readback') {
          const current = rows.find(row => row.core.id === pending.coreId)?.core;
          assertEdgeContract(current !== undefined && !current.archived && current.isActive === pending.isActive,
            'eventCore.activation.readback', 'the same non-archived Core with the requested active state');
        }
        this.pending.set(null);
        return { rows, confirmedActive: pending.phase === 'readback' ? pending.isActive : null };
      }),
      tap({
        error: (error: unknown) => {
          if (pending) this.failure.set({ actorId: pending.actorId, error });
        },
      }),
    );
  }

  endReadback(pending: CoreActivationContext): boolean {
    if (pending !== this.pending() || !this.canEndReadback()) return false;
    this.pending.set({ ...pending, phase: 'refresh' });
    return true;
  }

  private isActor(actorId: string): boolean {
    return this.auth.userId() === actorId && this.auth.hasRole('admin');
  }
}
