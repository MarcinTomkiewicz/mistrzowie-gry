import { FormControl, FormGroup, FormRecord } from '@angular/forms';

import { CONTRACT_CALCULATION_OPERATORS, type ContractCalculation } from '../types/contract-template-configuration';

type CalculationNodeForm = ReturnType<typeof createNodeForm>;
export type ContractCalculationForm = FormRecord<CalculationNodeForm>;

export function createContractCalculationForm(calculation?: ContractCalculation): ContractCalculationForm {
  const form = new FormRecord<CalculationNodeForm>({});
  patchContractCalculationForm(form, calculation);
  return form;
}

export function patchContractCalculationForm(form: ContractCalculationForm, calculation?: ContractCalculation): void {
  const nodes = new Map(calculation ? calculationNodes(calculation) : []);
  for (const key of Object.keys(form.controls)) {
    if (!nodes.has(key)) form.removeControl(key, { emitEvent: false });
  }
  for (const [key, node] of nodes) {
    const control = form.controls[key];
    if (!control) form.addControl(key, createNodeForm(node), { emitEvent: false });
    else {
      const current = control.getRawValue();
      const value = nodeValue(node);
      if (current.kind !== node.kind || current.value !== value || current.opaque !== opaqueNode(node)) {
        control.setValue({ kind: node.kind, value, opaque: opaqueNode(node) }, { emitEvent: false, onlySelf: true });
      }
    }
  }
  form.updateValueAndValidity({ emitEvent: false, onlySelf: true });
}

export function mapContractCalculationForm(form: ContractCalculationForm, path = ''): ContractCalculation | undefined {
  const node = form.controls[path];
  if (!node) return undefined;
  const { kind, value, opaque } = node.getRawValue();
  switch (kind) {
    case 'field': return { kind, fieldId: value };
    case 'constant': return { kind, value };
    case 'rowNumber': return value ? { kind, selectId: value } : { kind };
    case 'lookup': {
      const [selectId, fieldId] = (value ?? '').split('/');
      return selectId && fieldId ? { kind, selectId, fieldId } : undefined;
    }
    case 'binary': {
      const left = mapContractCalculationForm(form, path + 'l');
      const right = mapContractCalculationForm(form, path + 'r');
      const operator = CONTRACT_CALCULATION_OPERATORS.find((item) => item === value);
      return left && right && operator ? { kind, operator, left, right } : undefined;
    }
    default: return opaque ?? undefined;
  }
}

function createNodeForm(node: ContractCalculation) {
  return new FormGroup({
    kind: new FormControl(node.kind, { nonNullable: true }),
    value: new FormControl(nodeValue(node), { nonNullable: true }),
    opaque: new FormControl(opaqueNode(node), { nonNullable: true }),
  });
}

function calculationNodes(node: ContractCalculation, path = ''): [string, ContractCalculation][] {
  return node.kind === 'binary'
    ? [[path, node], ...calculationNodes(node.left, path + 'l'), ...calculationNodes(node.right, path + 'r')]
    : [[path, node]];
}

export function contractCalculationLookupKey(node: Extract<ContractCalculation, { kind: 'lookup' }>): string {
  return node.selectId + '/' + node.fieldId;
}

function nodeValue(node: ContractCalculation): string {
  switch (node.kind) {
    case 'field': return node.fieldId;
    case 'constant': return node.value;
    case 'binary': return node.operator;
    case 'lookup': return contractCalculationLookupKey(node);
    case 'rowNumber': return node.selectId ?? '';
    default: return '';
  }
}

function opaqueNode(node: ContractCalculation): ContractCalculation | null {
  switch (node.kind) {
    case 'field':
    case 'constant':
    case 'binary':
    case 'lookup':
    case 'rowNumber': return null;
    default: return node;
  }
}
