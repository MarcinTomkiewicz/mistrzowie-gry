import { Directive, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type ControlValueAccessor, type FormControl, NgControl } from '@angular/forms';

import type { TreeNode } from 'primeng/api';
import type { Tree } from 'primeng/tree';
import { TreeSelect } from 'primeng/treeselect';

import type { CatalogDescriptionTarget } from '../../../core/types/commercial-catalog';

export interface CatalogTargetNode extends TreeNode<CatalogDescriptionTarget> {
  key: string;
  label: string;
  data: CatalogDescriptionTarget;
  selectedLabel: string;
  children?: CatalogTargetNode[];
}

@Directive({ selector: 'p-treeselect[appCatalogDescriptionTargets]' })
export class CatalogDescriptionTargets implements ControlValueAccessor {
  readonly targets = input.required<{
    control: FormControl<CatalogDescriptionTarget[]>;
    nodeFor: (target: CatalogDescriptionTarget) => CatalogTargetNode;
  }>({ alias: 'appCatalogDescriptionTargets' });

  private readonly picker = inject(TreeSelect, { self: true });
  private change: (value: CatalogDescriptionTarget[]) => void = () => undefined;
  private touched: () => void = () => undefined;

  constructor() {
    inject(NgControl, { self: true }).valueAccessor = this;
    this.picker.onShow.pipe(takeUntilDestroyed()).subscribe(() => this.project(this.targets().control.value));
    this.picker.onNodeSelect.pipe(takeUntilDestroyed()).subscribe(({ node }) => this.toggle(node, true));
    this.picker.onNodeUnselect.pipe(takeUntilDestroyed()).subscribe(({ node }) => this.toggle(node, false));
  }

  writeValue(targets: CatalogDescriptionTarget[]): void {
    this.picker.writeValue(targets.map(this.targets().nodeFor));
    if (this.picker.overlayVisible) this.project(targets);
  }

  registerOnChange(change: (value: CatalogDescriptionTarget[]) => void): void {
    this.change = change;
  }

  registerOnTouched(touched: () => void): void {
    this.touched = touched;
    this.picker.registerOnTouched(touched);
  }

  setDisabledState(disabled: boolean): void {
    this.picker.setDisabledState(disabled);
  }

  // PrimeNG creates the tree lazily. Replay only explicit choices through its checkbox propagation.
  private project(targets: CatalogDescriptionTarget[]): void {
    const tree = this.picker.treeViewChild;
    if (!tree) return;
    this.picker.resetPartialSelected();
    tree.selection.set([]);
    for (const node of targets.map(this.targets().nodeFor)) {
      tree.propagateDown(node, true);
      if (node.parent) tree.propagateUp(node.parent, true);
    }
  }

  private toggle(node: TreeNode<CatalogDescriptionTarget>, selected: boolean): void {
    const tree = this.picker.treeViewChild;
    if (!tree || !node.data) throw new TypeError('Invalid catalog description target event.');
    const { control, nodeFor } = this.targets();
    const next = control.value.flatMap((target) => {
      const current = nodeFor(target);
      if (contains(node, current)) return [];
      if (!selected && contains(current, node)) return remainingTargets(tree, current);
      return [target];
    });
    if (selected) next.push(node.data);
    this.change(next);
    this.touched();
  }
}

function contains(branch: TreeNode<CatalogDescriptionTarget>, node: TreeNode<CatalogDescriptionTarget>): boolean {
  return branch === node || (!!node.parent && contains(branch, node.parent));
}

// Split only a previously explicit branch. A checked ancestor of individually chosen items stays visual.
function remainingTargets(tree: Tree, node: CatalogTargetNode): CatalogDescriptionTarget[] {
  if (tree.isSelected(node)) return [node.data];
  return node.partialSelected && node.children ? node.children.flatMap((child) => remainingTargets(tree, child)) : [];
}
