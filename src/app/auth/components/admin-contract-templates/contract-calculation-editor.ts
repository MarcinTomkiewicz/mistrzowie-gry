import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, input, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';

import { CONTRACT_CALCULATION_LIMITS } from '../../../core/configs/client-contracts.config';
import {
  calculationChildKind, calculationChildren, contractCalculationOperators, contractExpressionKind, contractSumFilterFields,
  isContractCalculation, matchesContractExpressionKind, type ContractExpressionKind,
} from '../../../core/domain/client-contracts/contract-expression';
import { contractConditionFields, contractLookups, contractSums } from '../../../core/domain/client-contracts/contract-field-scope';
import {
  calculationChildPath, calculationEntries, contractCalculationSourceKey, initialCalculationNode, type ContractCalculationForm,
} from '../../../core/factories/contract-calculation-form.factory';
import type { ContractCalculation, ContractField, ContractGroup, ContractScope } from '../../../core/types/contract-template-configuration';
import { setControlEnabled } from '../../../core/utils/form-controls';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { contractConditionOptions } from './contract-configuration-fields';

const kinds: readonly ContractCalculation['kind'][] = [
  'field', 'constant', 'binary', 'lookup', 'rowNumber', 'literal', 'if', 'count', 'sum', 'concat',
];

@Component({
  selector: 'app-contract-calculation-editor',
  imports: [ReactiveFormsModule, NgTemplateOutlet, InputNumberModule, InputTextModule, SelectModule, TextareaModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './contract-calculation-editor.html',
})
export class ContractCalculationEditor {
  readonly calculation = input.required<ContractCalculation>();
  readonly field = input.required<ContractField>();
  readonly groups = input.required<readonly ContractGroup[]>();
  readonly scope = input.required<ContractScope>();
  readonly editable = input(true);
  readonly form = input.required<ContractCalculationForm>();

  protected readonly limits = CONTRACT_CALCULATION_LIMITS;
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly children = calculationChildren;
  protected readonly childPath = calculationChildPath;
  protected readonly childKind = calculationChildKind;
  protected readonly resultKind = computed(() => contractExpressionKind(this.field().kind));
  private readonly entries = computed(() => calculationEntries(this.calculation(), this.resultKind()));
  protected readonly valid = computed(() => isContractCalculation(this.calculation(), this.scope(), this.field().kind) &&
    this.entries().every(({ node }) => (node.kind !== 'count' && node.kind !== 'sum') || this.groupLabels().has(node.groupId)));
  private readonly groupLabels = computed(() => new Map(
    this.groups().filter(({ label }) => label.trim()).map(({ id, label }) => [id, label]),
  ));
  private readonly groupOptions = computed(() => [...this.scope().groups.keys()].flatMap((value) => {
    const label = this.groupLabels().get(value);
    return label ? [{ value, label }] : [];
  }));
  private readonly sumOptions = computed(() => contractSums(this.scope()).flatMap(({ node, field }) => {
    const group = this.groupLabels().get(node.groupId);
    return group ? [{
      value: contractCalculationSourceKey(node),
      label: group + ' - ' + this.i18n.fieldLabel(field.label),
    }] : [];
  }));
  private readonly rowSources = computed(() => [
    ...(this.scope().groupId ? [{ value: '', label: this.i18n.calculation().currentRow }] : []),
    ...[...this.scope().fields.values()].filter(({ optionsFrom }) => !!optionsFrom)
      .map(({ id, label }) => ({ value: id, label: this.i18n.fieldLabel(label) })),
  ]);
  protected readonly booleanOptions = computed(() => [
    { value: true, label: this.i18n.values().yes }, { value: false, label: this.i18n.values().no },
  ]);

  constructor() {
    effect(() => {
      this.calculation();
      const editable = this.editable();
      for (const node of Object.values(this.form().controls)) {
        for (const control of Object.values(node.controls)) setControlEnabled(control, editable);
      }
    });
  }

  protected readonly kindOptions = computed(() => new Map(
    this.entries().map(({ node, path, expected }) =>
      [path, this.nodeKindOptions(node, path.split('/').length, expected)] as const),
  ));

  private nodeKindOptions(node: ContractCalculation, depth: number, expected: ContractExpressionKind) {
    const copy = this.i18n.calculation();
    return kinds.map(value => {
      const proposed = value === node.kind ? node : initialCalculationNode(value, this.scope(), expected, node);
      const disabled = !proposed || depth + height(proposed) - 1 > CONTRACT_CALCULATION_LIMITS.depth ||
        this.entries().length - countNodes(node) + countNodes(proposed) > CONTRACT_CALCULATION_LIMITS.nodes;
      const label = value === 'binary' && expected === 'boolean' ? copy.comparison : copy.kinds[value];
      return { value, label, disabled };
    });
  }

  protected valueOptions(node: ContractCalculation, expected: ContractExpressionKind) {
    switch (node.kind) {
      case 'field': return [...this.scope().fields.values()]
        .filter(field => matchesContractExpressionKind(contractExpressionKind(field.kind), expected))
        .map(({ id, label }) => ({ value: id, label: this.i18n.fieldLabel(label) }));
      case 'lookup': return contractLookups(this.scope(), expected).map(({ node, role, field }) => ({
        value: contractCalculationSourceKey(node), label: this.i18n.fieldLabel(role.label) + ' - ' + this.i18n.fieldLabel(field.label),
      }));
      case 'rowNumber': return this.rowSources();
      case 'count': return this.groupOptions();
      case 'sum': return this.sumOptions();
      case 'binary': return contractCalculationOperators(expected).map((value) => ({ value, label: value }));
      default: return [];
    }
  }

  protected conditionSources(node: ContractCalculation) {
    const fields = this.conditionScope(node);
    return fields ? contractConditionFields(fields).map(({ id, label }) => ({ value: id, label: this.i18n.fieldLabel(label) })) : [];
  }

  protected conditionValues(node: ContractCalculation) {
    const condition = node.kind === 'if' ? node.condition : node.kind === 'sum' ? node.where : undefined;
    return contractConditionOptions(condition && this.conditionScope(node)?.get(condition.fieldId), this.i18n.values());
  }

  protected maxParts(node: Extract<ContractCalculation, { kind: 'concat' }>): number {
    return Math.min(this.limits.maxConcatParts, node.parts.length + this.limits.nodes - this.entries().length);
  }

  private conditionScope(node: ContractCalculation) {
    return node.kind === 'sum' ? contractSumFilterFields(this.scope(), node.groupId) : this.scope().fields;
  }
}

function countNodes(node: ContractCalculation): number {
  return 1 + calculationChildren(node).reduce((count, child) => count + countNodes(child), 0);
}

function height(node: ContractCalculation): number {
  return 1 + Math.max(0, ...calculationChildren(node).map(height));
}
