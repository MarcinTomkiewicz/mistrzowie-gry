import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { CONTRACT_CALCULATION_LIMITS } from '../../../core/configs/client-contracts.config';
import { calculationChildren, isContractCalculation } from '../../../core/domain/client-contracts/contract-expression';
import { contractLookups } from '../../../core/domain/client-contracts/contract-field-scope';
import { isNumericFieldKind } from '../../../core/domain/client-contracts/contract-scalar';
import { contractCalculationLookupKey, type ContractCalculationForm } from '../../../core/factories/contract-calculation-form.factory';
import {
  CONTRACT_CALCULATION_OPERATORS, type ContractCalculation, type ContractField, type ContractScope,
} from '../../../core/types/contract-template-configuration';
import { setControlEnabled } from '../../../core/utils/form-controls';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';

@Component({
  selector: 'app-contract-calculation-editor',
  imports: [ReactiveFormsModule, NgTemplateOutlet, InputTextModule, SelectModule],
  templateUrl: './contract-calculation-editor.html',
})
export class ContractCalculationEditor {
  readonly calculation = input.required<ContractCalculation>();
  readonly field = input.required<ContractField>();
  readonly scope = input.required<ContractScope>();
  readonly editable = input(true);
  readonly form = input.required<ContractCalculationForm>();

  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly operators = CONTRACT_CALCULATION_OPERATORS.map((value) => ({ value, label: value }));
  protected readonly sides = ['left', 'right'] as const;
  protected readonly numeric = computed(() => isNumericFieldKind(this.field().kind));
  protected readonly sources = computed(() => Array.from(this.scope().fields.values())
    .filter(({ kind }) => isNumericFieldKind(kind))
    .map(({ id, label }) => ({ value: id, label: this.i18n.fieldLabel(label) })));
  private readonly roles = computed(() => Array.from(this.scope().fields.values()).filter(({ optionsFrom }) => !!optionsFrom));
  protected readonly lookups = computed(() => contractLookups(this.scope(), this.field().kind).map(({ node, role, field }) => ({
    node, value: contractCalculationLookupKey(node), label: this.i18n.fieldLabel(role.label) + ' - ' + this.i18n.fieldLabel(field.label),
  })));
  protected readonly rowSources = computed(() => [
    ...(this.scope().groupId ? [{ value: '', label: this.i18n.calculation().currentRow }] : []),
    ...this.roles().map(({ id, label }) => ({ value: id, label: this.i18n.fieldLabel(label) })),
  ]);
  protected readonly valid = computed(() => isContractCalculation(this.calculation(), this.scope(), this.field().kind));
  protected readonly kindsByDepth = computed(() => {
    const labels = this.i18n.calculation().kinds;
    const full = countNodes(this.calculation()) + 2 > CONTRACT_CALCULATION_LIMITS.nodes;
    return Array.from({ length: CONTRACT_CALCULATION_LIMITS.depth }, (_, level) => [
      ...(this.numeric() ? [
        { value: 'field', label: labels.field, disabled: !this.sources().length },
        { value: 'constant', label: labels.constant, disabled: false },
        { value: 'binary', label: labels.binary, disabled: full || level + 1 === CONTRACT_CALCULATION_LIMITS.depth },
        { value: 'rowNumber', label: labels.rowNumber, disabled: !this.rowSources().length },
      ] : []),
      { value: 'lookup', label: labels.lookup, disabled: !this.lookups().length },
    ]);
  });

  constructor() {
    effect(() => {
      this.calculation();
      const editable = this.editable();
      for (const { controls: { kind, value } } of Object.values(this.form().controls)) {
        setControlEnabled(kind, editable);
        setControlEnabled(value, editable);
      }
    });
  }
}

function countNodes(node: ContractCalculation): number {
  return 1 + calculationChildren(node).reduce((count, child) => count + countNodes(child), 0);
}
