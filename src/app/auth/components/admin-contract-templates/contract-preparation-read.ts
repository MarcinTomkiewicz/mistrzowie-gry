import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  catchError,
  defer,
  forkJoin,
  map,
  type Observable,
  of,
  type Subscription,
  switchMap,
} from 'rxjs';

import { matchesContractSectionTarget } from '../../../core/domain/client-contracts/contract-form-sections';
import {
  contractTemplateContexts,
  matchesContractCatalogContext,
} from '../../../core/domain/client-contracts/contract-preparation-selection';
import { hasCompleteConfiguration } from '../../../core/domain/client-contracts/contract-template-validation';
import { contractAddonGroups } from '../../../core/domain/client-contracts/contract-terms-groups';
import { AdminContractAgreements } from '../../../core/services/admin-contract-templates/admin-contract-agreements';
import { AdminContractCatalog } from '../../../core/services/admin-contract-templates/admin-contract-catalog';
import { AdminContractTemplates } from '../../../core/services/admin-contract-templates/admin-contract-templates';
import type { ContractAgreementEdit } from '../../../core/types/contract-agreement';
import type { ContractCatalogContext } from '../../../core/types/contract-catalog-context';
import type { ContractFormSectionsState } from '../../../core/types/contract-form-sections';
import type {
  CatalogContractTemplate,
  VerifiedContractTemplate,
} from '../../../core/types/contract-pdf';
import type { ContractPreparationContext } from '../../../core/types/contract-preparation-selection';
import type { ContractPreparationLoadState } from '../../../core/types/contract-preparation-state';
import type { ContractConfiguration } from '../../../core/types/contract-template';
import type { ContractFamilyContextSnapshot } from '../../../core/types/contract-template-catalog-state';
import { assertEdgeContract } from '../../../core/utils/edge-contract';
import { injectContractFamilySnapshotRead } from './contract-family-read';
import {
  contractAccessError,
  contractSectionError,
} from './contract-section-errors';
import { ContractTemplatesFacade } from './contract-templates-facade';

export function injectContractPreparationRead() {
  const catalog = inject(ContractTemplatesFacade);
  const api = inject(AdminContractTemplates);
  const agreements = inject(AdminContractAgreements);
  const contracts = inject(AdminContractCatalog);
  const readFamilies = injectContractFamilySnapshotRead();
  const destroyRef = inject(DestroyRef);
  const data = signal<ContractPreparationLoadState>({ status: 'idle' });
  let request: Subscription | undefined;

  function clear() {
    request?.unsubscribe();
    request = undefined;
    data.set({ status: 'idle' });
  }

  function load(read: Observable<ContractPreparationLoadState>) {
    request?.unsubscribe();
    data.set({ status: 'loading' });
    request = read.pipe(takeUntilDestroyed(destroyRef)).subscribe({
      next: (state) => data.set(state),
      error: (error: unknown) =>
        data.set({
          status: 'load-failed',
          accessError: contractAccessError(error),
        }),
    });
  }

  function contextFor(
    selected: ContractPreparationContext,
    families: ContractFamilyContextSnapshot,
    revision: ContractConfiguration,
  ) {
    return contracts
      .getContext(selected.template.template_id, selected.productId)
      .pipe(
        map((context) => {
          assertEdgeContract(
            matchesContractCatalogContext(
              selected,
              families,
              revision,
              context,
            ),
            'context',
            'the current published selection and template revision',
          );
          return context;
        }),
      );
  }

  function sections(
    snapshot: VerifiedContractTemplate,
    edit: ContractAgreementEdit | null,
    context: ContractCatalogContext | null,
  ): Observable<ContractPreparationLoadState> {
    return api
      .getFormSections(
        snapshot.revision,
        edit
          ? { mode: 'edit', document_id: edit.document_id }
          : { mode: 'generator', document_id: null },
      )
      .pipe(
        map(({ sections, configurationMd5 }): ContractPreparationLoadState => {
          if (context && configurationMd5 !== context.configurationFingerprint)
            return { status: 'load-failed', accessError: null };
          return { status: 'ready', snapshot, edit, sections, context };
        }),
        catchError((error: unknown) =>
          of<ContractPreparationLoadState>({
            status: 'sections-failed',
            snapshot,
            edit,
            context,
            error: contractSectionError(error),
          }),
        ),
      );
  }

  function values(
    snapshot: CatalogContractTemplate,
    edit: ContractAgreementEdit | null,
    context: ContractCatalogContext | null,
  ) {
    return snapshot.pages &&
      hasCompleteConfiguration(snapshot.revision.configuration, snapshot.pages)
      ? sections(snapshot, edit, context)
      : of<ContractPreparationLoadState>({ status: 'invalid-configuration' });
  }

  function select(
    selected: ContractPreparationContext,
    families: ContractFamilyContextSnapshot,
  ) {
    const { template, categoryId } = selected;
    if (categoryId !== null) {
      load(
        api.getConfiguration(template.template_id, 'generator').pipe(
          switchMap((revision) => {
            const { configuration } = revision;
            assertEdgeContract(
              !!configuration,
              'configuration',
              'a linked configuration',
            );
            return forkJoin({
              context: contextFor(selected, families, revision),
              source: api.getFormSections(revision, {
                mode: 'generator',
                document_id: null,
              }),
            }).pipe(
              map(({ context, source }) => {
                assertEdgeContract(
                  source.configurationMd5 === context.configurationFingerprint,
                  'context',
                  'the confirmed configuration',
                );
                return {
                  status: 'linked' as const,
                  context,
                  groups: contractAddonGroups(configuration),
                };
              }),
            );
          }),
        ),
      );
      return;
    }
    load(
      api
        .loadTemplate(template, 'generator')
        .pipe(
          switchMap((snapshot) =>
            contextFor(selected, families, snapshot.revision).pipe(
              switchMap((context) => values(snapshot, null, context)),
            ),
          ),
        ),
    );
  }

  function openEdit(id: string) {
    load(
      agreements
        .readEdit(id)
        .pipe(switchMap(({ snapshot, edit }) => values(snapshot, edit, null))),
    );
  }

  function previewContext(
    snapshot: VerifiedContractTemplate,
    example?: Signal<ContractFormSectionsState | null>,
  ) {
    return defer(() => {
      const current = data();
      if (current.status === 'ready' && current.snapshot === snapshot)
        return of(current.context);
      const source = example?.();
      const { revision } = snapshot;
      const templates = catalog.templates();
      const families = catalog.families();
      const template = templates.find(
        (t) => t.template_id === revision.template_id,
      );
      const family = families.find((f) => f.family === revision.family);
      const available = () =>
        !catalog.loading() &&
        !catalog.loadFailed() &&
        templates === catalog.templates() &&
        families === catalog.families() &&
        source === example?.();
      assertEdgeContract(
        current.status === 'idle' &&
          !!source &&
          matchesContractSectionTarget(source, revision) &&
          !!template &&
          template.status !== 'retired' &&
          !!family &&
          available(),
        'example',
        'the current editor template',
      );
      return readFamilies(families).pipe(
        switchMap((links) => {
          const choices =
            links && contractTemplateContexts(links, family, template);
          assertEdgeContract(
            !!links && choices?.length === 1 && available(),
            'example',
            'one resolved selection',
          );
          return contextFor(choices[0], links, revision);
        }),
        map((context) => {
          assertEdgeContract(
            available() &&
              !context.linked &&
              source.configurationMd5 === context.configurationFingerprint,
            'example',
            'a confirmed manual example',
          );
          return context;
        }),
      );
    });
  }

  return {
    template: data.asReadonly(),
    clear,
    select,
    openEdit,
    previewContext,
    retrySections(
      failed: Extract<
        ContractPreparationLoadState,
        { status: 'sections-failed' }
      >,
    ) {
      load(sections(failed.snapshot, failed.edit, failed.context));
    },
  };
}
