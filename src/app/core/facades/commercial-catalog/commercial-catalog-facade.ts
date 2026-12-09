import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { catchError, defer, finalize, map, of, type Subscription } from 'rxjs';

import { hasActiveCatalogRelations, updateCatalogDraft } from '../../domain/commercial-catalog/catalog-draft';
import { CommercialCatalogAdmin } from '../../services/commercial-catalog/commercial-catalog-admin';
import type { CatalogChange, CatalogContext, CatalogContextRequest, CatalogIssue, CatalogState, CatalogVersion } from '../../types/commercial-catalog';
import { EdgeFunctionError } from '../../types/edge-function-error';
import { RpcError } from '../../types/rpc-error';

type CatalogRead<T> =
  | { status: 'loading' }
  | { status: 'ready'; value: T }
  | { status: 'error'; issue: CatalogIssue };

@Injectable()
export class CommercialCatalogFacade {
  private readonly admin = inject(CommercialCatalogAdmin);
  private readonly destroyRef = inject(DestroyRef);
  private readonly catalog = signal<CatalogRead<CatalogState>>({ status: 'loading' });
  private readonly resolved = signal<CatalogRead<CatalogContext> | null>(null);
  private readonly writing = signal(false);
  private readRequest?: Subscription;
  private resolveRequest?: Subscription;

  readonly state = this.catalog.asReadonly();
  readonly context = this.resolved.asReadonly();
  readonly saving = this.writing.asReadonly();
  readonly versionControl = new FormControl<CatalogVersion>('draft', { nonNullable: true });
  readonly version = toSignal(this.versionControl.valueChanges, { initialValue: this.versionControl.value });
  readonly snapshot = computed(() => {
    const state = this.catalog();
    return state.status === 'ready' ? state.value[this.version()] : null;
  });

  load(): void {
    if (this.writing()) return;
    this.readRequest?.unsubscribe();
    this.catalog.set({ status: 'loading' });
    this.readRequest = this.admin.get().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (value) => this.catalog.set({ status: 'ready', value }),
      error: (error: unknown) => this.catalog.set({ status: 'error', issue: toCatalogIssue(error) }),
    });
  }

  save(expectedRevision: number, change: CatalogChange) {
    return defer(() => {
      const current = this.catalog();
      if (this.writing() || this.version() !== 'draft' || current.status !== 'ready' ||
        current.value.draftRevision !== expectedRevision) {
        return of<CatalogIssue>({ kind: 'conflict' });
      }

      const { draft } = current.value;
      if (change.kind !== 'order' && change.entry.data.archived && hasActiveCatalogRelations(draft, change)) {
        return of<CatalogIssue>({ kind: 'relations' });
      }

      const document = updateCatalogDraft(draft, change);
      if (!document) return of<CatalogIssue>({ kind: 'invalid' });

      this.writing.set(true);
      this.versionControl.disable({ emitEvent: false });
      return this.admin.save(expectedRevision, document).pipe(
        map((value) => {
          this.catalog.set({ status: 'ready', value });
          return null;
        }),
        catchError((error: unknown) => of(toCatalogIssue(error))),
        finalize(() => {
          this.versionControl.enable({ emitEvent: false });
          this.writing.set(false);
        }),
      );
    });
  }

  resolve(request: CatalogContextRequest): void {
    this.resolveRequest?.unsubscribe();
    this.resolved.set({ status: 'loading' });
    this.resolveRequest = this.admin.resolve(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (value) => this.resolved.set({ status: 'ready', value }),
      error: (error: unknown) => this.resolved.set({ status: 'error', issue: toCatalogIssue(error) }),
    });
  }

  clearContext(): void {
    this.resolveRequest?.unsubscribe();
    this.resolved.set(null);
  }
}

function toCatalogIssue(error: unknown): CatalogIssue {
  if (error instanceof EdgeFunctionError) return { kind: 'contract' };
  if (!(error instanceof RpcError)) return { kind: 'failed' };

  switch (error.code) {
    case '40001': return { kind: 'conflict' };
    case '42501': return { kind: 'forbidden' };
    case 'P0002': return { kind: 'unavailable' };
    case '22023':
    case '23505':
    case '23514': return { kind: 'invalid', detail: error.message };
    default: return { kind: 'failed' };
  }
}
