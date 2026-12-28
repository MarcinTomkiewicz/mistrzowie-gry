import { Component, computed, input, output, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TreeSelectModule } from 'primeng/treeselect';

import {
  catalogDescriptionRequirementKey, isCatalogDescriptionItemTarget,
} from '../../../core/domain/commercial-catalog/catalog-descriptions';
import { compareCatalogEntries, getCatalogOrderEntries } from '../../../core/domain/commercial-catalog/catalog-draft';
import type { CatalogDescriptionRequirementForm } from '../../../core/factories/commercial-catalog/catalog-description-definition-form';
import { createCommonFormI18n } from '../../../core/translations/common.i18n';
import type { CatalogDescriptionTarget, CatalogDocument, CatalogItem } from '../../../core/types/commercial-catalog';
import { CatalogDescriptionTargets, type CatalogTargetNode } from './catalog-description-targets';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-description-requirement-fields',
  imports: [ReactiveFormsModule, ButtonModule, SelectModule, TreeSelectModule, CatalogDescriptionTargets],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-description-requirement-fields.html',
})
export class CatalogDescriptionRequirementFields {
  readonly form = input.required<CatalogDescriptionRequirementForm>();
  readonly controlId = input.required<string>();
  readonly draft = input.required<Readonly<CatalogDocument>>();
  readonly duplicate = input.required<boolean>();
  readonly remove = output<void>();

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly validation = createCommonFormI18n();
  protected readonly choices = computed(() => {
    const { required, optional } = this.i18n.copy().descriptionDefinitions;
    return [{ label: required, value: true }, { label: optional, value: false }];
  });

  protected readonly targets = computed(() => {
    const draft = this.draft();
    const { kind: { value: kind }, targets: control } = this.form().controls;
    const copy = this.i18n.copy().descriptionDefinitions;
    const nodes = new Map<string, CatalogTargetNode>();
    const node = (data: CatalogDescriptionTarget, label: string, selectedLabel = label): CatalogTargetNode => {
      const key = catalogDescriptionRequirementKey(kind, data);
      const entry = { key, label, selectedLabel, data };
      nodes.set(key, entry);
      return entry;
    };
    const nodeFor = (target: CatalogDescriptionTarget) => {
      const entry = nodes.get(catalogDescriptionRequirementKey(kind, target));
      if (!entry) throw new TypeError('Unknown catalog description target.');
      return entry;
    };

    const items = draft.items.filter((item) => isCatalogDescriptionItemTarget(item, kind)).sort(compareCatalogEntries);
    const itemNode = ({ id, data }: CatalogItem, category?: CatalogTargetNode) =>
      node({ scope: 'item', targetId: id }, data.name, category ? `${category.label} / ${data.name}` : data.name);
    const root = node({ scope: 'catalog', targetId: null }, kind === 'product' ? copy.catalog : copy.allAddons);
    root.expanded = true;
    if (kind === 'addon') {
      root.children = items.map((item) => itemNode(item));
    } else {
      root.children = getCatalogOrderEntries(draft, { kind: 'category' }).map(({ id, data }) =>
        node({ scope: 'category', targetId: id }, data.name, this.i18n.labels().category + ' - ' + data.name));
      for (const item of items) {
        if (item.kind !== 'product') continue;
        const category = nodeFor({ scope: 'category', targetId: item.categoryId });
        (category.children ??= []).push(itemNode(item, category));
      }
    }
    return { control, kind, nodeFor, options: [root] };
  });

  protected selectedLabel(targets: readonly CatalogDescriptionTarget[]): string {
    if (!targets.length) return this.i18n.actions().select;
    const { kind, nodeFor } = this.targets();
    if (targets.length === 1) return nodeFor(targets[0]).selectedLabel;

    const categories = targets.filter(({ scope }) => scope === 'category').length;
    const items = targets.length - categories;
    const { products, addons } = this.i18n.labels();
    const itemLabel = kind === 'product' ? products : addons;
    return [
      categories && `${this.i18n.copy().categories} (${categories})`,
      items && `${itemLabel} (${items})`,
    ].filter(Boolean).join(', ');
  }
}
