import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { CONTRACT_CALCULATION_LIMITS } from '../../../core/configs/client-contracts.config';
import { isContractCalculation, isNumericFieldKind } from '../../../core/domain/client-contracts/contract-template-validation';
import {
  CONTRACT_CALCULATION_OPERATORS, type ContractCalculation, type ContractField,
} from '../../../core/types/contract-template-configuration';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';

@Component({
  selector: 'app-contract-calculation-editor',
  imports: [FormsModule, NgTemplateOutlet, InputTextModule, SelectModule],
  templateUrl: './contract-calculation-editor.html',
})
export class ContractCalculationEditor {
  readonly calculation = input.required<ContractCalculation>();
  readonly fieldId = input.required<string>();
  readonly earlier = input.required<readonly ContractField[]>();
  readonly editable = input(true);
  readonly changed = output<ContractCalculation>();

  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly operators = CONTRACT_CALCULATION_OPERATORS.map((value) => ({ value, label: value }));
  protected readonly sides = ['left', 'right'] as const;
  protected readonly sources = computed(() => this.earlier()
    .filter(({ kind }) => isNumericFieldKind(kind))
    .map(({ id, label }) => ({ value: id, label: this.i18n.fieldLabel(label) })));
  protected readonly valid = computed(() => {
    const sources = new Set(this.sources().map(({ value }) => value));
    return isContractCalculation(this.calculation(), (id) => sources.has(id));
  });
  protected readonly kindsByDepth = computed(() => {
    const labels = this.i18n.calculation().kinds;
    const full = countNodes(this.calculation()) + 2 > CONTRACT_CALCULATION_LIMITS.nodes;
    return Array.from({ length: CONTRACT_CALCULATION_LIMITS.depth }, (_, level) => [
      { value: 'field', label: labels.field, disabled: !this.sources().length },
      { value: 'constant', label: labels.constant, disabled: false },
      { value: 'binary', label: labels.binary, disabled: full || level + 1 === CONTRACT_CALCULATION_LIMITS.depth },
    ]);
  });

  protected setKind(path: string, node: ContractCalculation, kind: ContractCalculation['kind']): void {
    if (node.kind === kind || !this.kindsByDepth()[path.length].some((option) => option.value === kind && !option.disabled)) return;
    switch (kind) {
      case 'field': {
        const source = this.sources()[0];
        if (source) this.replace(path, { kind: 'field', fieldId: source.value });
        return;
      }
      case 'constant': this.replace(path, { kind: 'constant', value: '0' }); return;
      case 'binary': this.replace(path, { kind: 'binary', operator: '+', left: node, right: { kind: 'constant', value: '0' } });
    }
  }

  protected setChoice(path: string, node: ContractCalculation, value: string): void {
    if (node.kind === 'field') {
      this.replace(path, { ...node, fieldId: value });
    } else if (node.kind === 'binary') {
      const operator = CONTRACT_CALCULATION_OPERATORS.find((option) => option === value);
      if (operator) this.replace(path, { ...node, operator });
    }
  }

  protected replace(path: string, replacement: ContractCalculation): void {
    if (this.editable()) this.changed.emit(replaceNode(this.calculation(), path, replacement));
  }
}

function replaceNode(node: ContractCalculation, path: string, replacement: ContractCalculation): ContractCalculation {
  if (!path.length) return replacement;
  if (node.kind !== 'binary') return node;
  const side = path[0] === 'l' ? 'left' : 'right';
  return { ...node, [side]: replaceNode(node[side], path.slice(1), replacement) };
}

function countNodes(node: ContractCalculation): number {
  return node.kind === 'binary' ? 1 + countNodes(node.left) + countNodes(node.right) : 1;
}
