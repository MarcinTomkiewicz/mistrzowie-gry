import { Component, computed, DestroyRef, inject, input, output, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { EMPTY, switchMap } from 'rxjs';

import type { TreeNode } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MultiSelectModule } from 'primeng/multiselect';
import { TableModule } from 'primeng/table';
import { TreeSelectModule } from 'primeng/treeselect';

import { LoadingOverlay } from '../../../common/loading-overlay/loading-overlay';
import { STATUS_BADGE_CLASS } from '../../../core/configs/badge-class.config';
import { getCatalogOrderEntries } from '../../../core/domain/commercial-catalog/catalog-draft';
import {
  archiveCatalogRule, catalogRuleTarget, catalogScopeTaken, type CatalogRuleScope,
} from '../../../core/domain/commercial-catalog/catalog-rules';
import { CommercialCatalogFacade } from '../../../core/facades/commercial-catalog/commercial-catalog-facade';
import {
  catalogRuleFields, createCatalogRuleForm, type CatalogRuleForm,
} from '../../../core/factories/commercial-catalog/catalog-rule-form';
import { UiConfirm } from '../../../core/services/ui-confirm/ui-confirm';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { CatalogAddon, CatalogDocument, CatalogIssue, CatalogRule } from '../../../core/types/commercial-catalog';
import { ResponsiveTableCell } from '../../common/responsive-table-cell/responsive-table-cell';
import { CatalogItemFields, type CatalogItemEditor } from './catalog-item-fields';
import { CommercialCatalogContext, type CatalogPreviewSelection } from './commercial-catalog-context';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

interface RuleNode extends TreeNode<CatalogRuleScope> {
  data: CatalogRuleScope;
  label: string;
}

type RuleEdit = { rule: CatalogRule | null; revision: number; draft: CatalogDocument };

@Component({
  selector: 'app-catalog-addon-rules',
  imports: [
    ReactiveFormsModule, ButtonModule, DialogModule, MultiSelectModule, TableModule, TreeSelectModule,
    LoadingOverlay, ResponsiveTableCell, CatalogItemFields, CommercialCatalogContext,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-addon-rules.html',
})
export class CatalogAddonRules {
  private readonly facade = inject(CommercialCatalogFacade);
  private readonly destroyRef = inject(DestroyRef);
  private readonly confirm = inject(UiConfirm);
  private readonly toast = inject(UiToast);
  private readonly fields = viewChild(CatalogItemFields);

  readonly addon = input.required<CatalogAddon>();
  readonly document = input.required<CatalogDocument>();
  readonly closed = output<void>();

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly badgeClass = STATUS_BADGE_CLASS;
  protected readonly saving = this.facade.saving;
  protected readonly editable = computed(() => this.facade.version() === 'draft' && !this.addon().data.archived);
  protected readonly editing = signal<RuleEdit | null>(null);
  protected readonly issue = signal<CatalogIssue | null>(null);
  protected readonly preview = signal<CatalogPreviewSelection | null>(null);
  protected readonly scope = new FormControl<RuleNode | null>(null, Validators.required);
  private readonly selected = toSignal(this.scope.valueChanges, { initialValue: this.scope.value });
  protected readonly fieldOptions = computed(() => catalogOptions(this.i18n.ruleFields()));
  protected readonly title = computed(() => {
    const copy = this.i18n.copy().rules;
    const edit = this.editing();
    const action = edit?.rule ? copy.edit : this.i18n.actions().addRule;
    return (edit ? action : copy.label) + ' - ' + this.addon().data.name;
  });
  protected readonly rows = computed(() => {
    const document = this.document();
    const labels = this.i18n.ruleFields();
    return document.rules.filter(({ addonId }) => addonId === this.addon().id).map((rule) => {
      const target = catalogRuleTarget(document, rule);
      if (!target) throw new TypeError('Missing catalog rule target.');
      const { category, product } = target;
      return {
        rule, name: product ? category.data.name + ' / ' + product.data.name : category.data.name,
        scope: product ? this.i18n.copy().rules.product : this.i18n.labels().category,
        fields: catalogRuleFields(rule.data.overrides).map((key) => labels[key]).join(', '),
      };
    });
  });
  protected readonly trackRow = (_index: number, row: { rule: CatalogRule }) => row.rule.id;

  protected readonly options = computed(() => {
    const draft = this.document();
    const taken = (scope: CatalogRuleScope) => catalogScopeTaken(draft.rules, this.addon().id, scope);
    const nodes: RuleNode[] = [];
    for (const { id, data } of getCatalogOrderEntries(draft, { kind: 'category' })) {
      const category = { categoryId: id, productId: null };
      const children: RuleNode[] = [];
      for (const product of getCatalogOrderEntries(draft, { kind: 'product', categoryId: id })) {
        const scope = { categoryId: null, productId: product.id };
        if (!taken(scope)) children.push({ key: 'product:' + product.id, label: product.data.name, data: scope, leaf: true });
      }
      const selectable = !taken(category);
      if (selectable || children.length) {
        nodes.push({ key: 'category:' + id, label: data.name, data: category, selectable, children });
      }
    }
    return nodes;
  });

  private readonly target = computed(() => {
    const edit = this.editing();
    const scope = edit?.rule ?? this.selected()?.data;
    if (!edit || !scope) return null;
    const target = catalogRuleTarget(edit.draft, scope);
    return target && { ...target, scope };
  });

  protected readonly editor = computed(() => {
    const edit = this.editing();
    const target = this.target();
    if (!edit || !target) return null;
    const { category, product, scope } = target;
    const addon = this.addon();
    let inherited = addon.data;
    if (product) {
      const read = this.facade.context();
      if (read?.status === 'loading') return { status: 'loading' as const };
      if (read?.status === 'error') return { status: 'error' as const, issue: read.issue };
      const context = read?.value;
      const source = context?.addons.find(({ id }) => id === addon.id);
      if (!context || context.state !== 'draft' || context.category.id !== category.id || context.product || !source) {
        return { status: 'error' as const, issue: null };
      }
      if (context.revision !== edit.revision) return { status: 'error' as const, issue: { kind: 'conflict' } as const };
      inherited = source.data;
    }
    const model = createCatalogRuleForm(addon, inherited, edit.draft.servicePresets, edit.rule);
    const item: CatalogItemEditor = {
      kind: 'addon', area: 'addons', entry: addon, form: model.form.controls.entry, servicePresets: edit.draft.servicePresets,
    };
    return {
      status: 'ready' as const, model, item, scope,
      name: product ? category.data.name + ' / ' + product.data.name : category.data.name,
    };
  });

  private readonly formEvents = toSignal(toObservable(this.editor).pipe(
    switchMap((editor) => editor?.status === 'ready' ? editor.model.form.events : EMPTY),
  ));
  protected readonly pendingRule = computed(() => {
    this.formEvents();
    const editor = this.editor();
    if (editor?.status !== 'ready' || this.saving() || this.issue()?.kind === 'conflict') return null;
    return editor.model.pendingRule(editor.scope);
  });

  constructor() {
    this.scope.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.loadSource());
    this.destroyRef.onDestroy(() => this.facade.clearContext());
  }

  protected start(rule: CatalogRule | null): void {
    const state = this.facade.state();
    if (!this.editable() || this.saving() || state.status !== 'ready' || rule?.data.archived) return;
    this.editing.set({ rule, draft: state.value.draft, revision: state.value.draftRevision });
    this.scope.reset();
  }

  protected loadSource(): void {
    this.issue.set(null);
    this.facade.clearContext();
    const target = this.target();
    if (target?.product) {
      this.facade.resolve({ categoryId: target.category.id, productId: null, state: 'draft' });
    }
  }

  protected cancel(): void {
    if (this.saving()) return;
    this.editing.set(null);
    this.scope.reset();
  }

  protected openContext(rule: CatalogRule, name: string): void {
    const target = catalogRuleTarget(this.document(), rule);
    if (!target || rule.data.archived) return;
    this.preview.set({
      kind: 'context', name,
      request: { categoryId: target.category.id, productId: rule.productId, state: this.facade.version() },
    });
  }

  protected archive(rule: CatalogRule, name: string): void {
    const state = this.facade.state();
    if (!this.editable() || this.saving() || state.status !== 'ready' || rule.data.archived) return;
    const actions = this.i18n.actions();
    this.confirm.modalDecision({
      header: actions.archive,
      message: this.i18n.copy().rules.archiveConfirm.replace('{{name}}', () => name),
      acceptLabel: actions.archive, rejectLabel: actions.cancel, acceptSeverity: 'danger',
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((accepted) => {
      if (accepted && !this.editing()) this.save(state.value.draftRevision, archiveCatalogRule(rule));
    });
  }

  protected submit(): void {
    const edit = this.editing();
    const editor = this.editor();
    const rule = this.pendingRule();
    if (!edit || editor?.status !== 'ready' || rule === null) return;

    const { model } = editor;
    model.form.markAllAsTouched();
    if (rule === 'invalid') {
      this.fields()?.revealInvalidTab();
      return;
    }
    if (rule === 'mappingError') {
      model.form.setErrors({ catalogMapping: true });
      this.toast.danger({ summary: this.i18n.copy().validation.invalid });
      return;
    }
    this.save(edit.revision, rule, model);
  }

  private save(revision: number, entry: CatalogRule, model?: CatalogRuleForm): void {
    if (!this.editable() || this.saving()) return;
    this.issue.set(null);
    this.scope.disable({ emitEvent: false });
    model?.form.disable();
    this.facade.save(revision, { kind: 'rule', entry }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((issue) => {
      this.scope.enable({ emitEvent: false });
      if (issue) {
        this.issue.set(issue);
        model?.form.enable();
        model?.syncFields();
        this.toast.danger({ summary: this.i18n.copy().errors[issue.kind], detail: issue.detail });
        return;
      }
      this.editing.set(null);
      this.scope.reset();
      this.toast.success({ summary: entry.data.archived ? this.i18n.values().archived : this.i18n.copy().saved });
    });
  }
}
