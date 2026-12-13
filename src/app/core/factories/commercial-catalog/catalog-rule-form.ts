import { FormControl, FormGroup, Validators } from '@angular/forms';

import type { CatalogRuleScope } from '../../domain/commercial-catalog/catalog-rules';
import { CATALOG_SERVICE_PRESET_KINDS, type CatalogServicePreset } from '../../types/catalog-service-parameters';
import type { CatalogAddon, CatalogOverrides, CatalogPolicy, CatalogRule } from '../../types/commercial-catalog';
import { equalJson } from '../../utils/equal-json';
import { setControlEnabled } from '../../utils/form-controls';
import { createUuidFormControl } from '../form-control.factory';
import { createCatalogDescriptionsForm } from './catalog-description-form';
import { createCatalogAddonFields, mapCatalogAddonForm } from './catalog-entry-form';
import { catalogControl } from './catalog-form-fields';
import { createCatalogPricesForm, syncCatalogPriceFields } from './catalog-price-form';
import { createCatalogServiceParametersForm, syncCatalogServiceParametersForm } from './catalog-service-parameter-form';

const PARAMETERS = [...CATALOG_SERVICE_PRESET_KINDS, 'facilitators'] as const;
const FIELDS = ['name', 'descriptions', 'prices', ...PARAMETERS, 'settlementPartyIds'] as const;
const POLICY = ['availability', 'quantitySource', 'defaultSelected', 'includedQuantity'] as const;
export type CatalogRuleField = Exclude<keyof CatalogOverrides, 'addonPolicy'> | keyof CatalogPolicy;

export function catalogRuleFields(overrides: CatalogRule['data']['overrides']): CatalogRuleField[] {
  return [
    ...FIELDS.filter((key) => Object.hasOwn(overrides, key)),
    ...POLICY.filter((key) => overrides.addonPolicy && Object.hasOwn(overrides.addonPolicy, key)),
  ];
}

export function createCatalogRuleForm(
  addon: CatalogAddon, inherited: CatalogAddon['data'], presets: readonly CatalogServicePreset[], rule: CatalogRule | null,
) {
  const saved = rule?.data;
  if (saved?.archived) throw new TypeError('An archived catalog rule is read-only.');
  const overrides: CatalogOverrides = saved?.overrides ?? {};
  // Seed the fields from the saved source. Only explicitly selected keys belong in the rule.
  const initial: CatalogAddon = {
    ...addon,
    data: {
      ...inherited, ...overrides, variantParameterKeys: addon.data.variantParameterKeys,
      addonPolicy: { ...inherited.addonPolicy, ...overrides.addonPolicy },
    },
  };
  const entry = createCatalogAddonFields(initial, 'addons', presets);
  const fields = new FormControl(catalogRuleFields(overrides), { nonNullable: true, validators: Validators.required });
  const included = catalogControl(initial.data.addonPolicy.includedQuantity !== null);
  const form = new FormGroup({ id: createUuidFormControl(rule?.id), fields, included, entry });
  const controls = entry.controls;
  const policy = controls.addonPolicy.controls;
  const parameters = controls.parameters;
  const { prices, descriptions } = controls;

  form.addValidators(() => {
    const { availability, defaultSelected } = controls.addonPolicy.getRawValue();
    if (availability === 'unavailable' && defaultSelected) return { catalogUnavailableDefault: true };
    return (availability === 'included') !== included.value ? { catalogIncludedQuantity: true } : null;
  });

  function selected(key: CatalogRuleField): boolean {
    return fields.value.includes(key);
  }

  function syncIncluded(): void {
    setControlEnabled(included, selected('includedQuantity'));
    setControlEnabled(policy.includedQuantity, included.enabled && included.value);
  }

  function syncFields(): void {
    controls.classification.disable({ emitEvent: false });
    controls.variantParameterKeys.disable({ emitEvent: false });
    for (const key of ['name', 'descriptions', 'prices', 'settlementPartyIds'] as const) {
      setControlEnabled(controls[key], selected(key));
    }
    if (controls.prices.enabled) controls.prices.controls.forEach(syncCatalogPriceFields);
    syncCatalogServiceParametersForm(parameters);
    for (const key of PARAMETERS) {
      if (!selected(key)) parameters.controls[key].disable({ emitEvent: false });
    }
    for (const key of ['availability', 'quantitySource', 'defaultSelected'] as const) {
      setControlEnabled(policy[key], selected(key));
    }
    syncIncluded();
    form.updateValueAndValidity();
  }

  function changeFields(): void {
    // Removing an override discards its draft. Re-selecting it starts from the inherited value.
    if (!selected('name')) controls.name.reset(inherited.name);
    if (!selected('descriptions') && controls.descriptions.enabled) {
      entry.setControl('descriptions', createCatalogDescriptionsForm(inherited.descriptions));
    }
    if (!selected('prices') && controls.prices.enabled) entry.setControl('prices', createCatalogPricesForm(inherited.prices));
    if (!selected('settlementPartyIds')) controls.settlementPartyIds.reset([...inherited.settlementPartyIds]);
    const changed = PARAMETERS.filter((key) => parameters.controls[key].enabled !== selected(key));
    if (changed.length) {
      const source = createCatalogServiceParametersForm(inherited, presets);
      for (const key of changed) parameters.setControl(key, source.controls[key]);
    }
    if (!selected('availability')) policy.availability.reset(inherited.addonPolicy.availability);
    if (!selected('quantitySource')) policy.quantitySource.reset(inherited.addonPolicy.quantitySource);
    if (!selected('defaultSelected')) policy.defaultSelected.reset(inherited.addonPolicy.defaultSelected);
    if (!selected('includedQuantity')) {
      const quantity = inherited.addonPolicy.includedQuantity;
      included.reset(quantity !== null);
      policy.includedQuantity.reset(quantity ?? {});
    }
    syncFields();
  }

  function selectedFields<T, K extends keyof T & CatalogRuleField>(data: T, keys: readonly K[]) {
    const values: Partial<Pick<T, K>> = {};
    for (const key of keys) {
      if (selected(key)) values[key] = data[key];
    }
    return values;
  }

  function mapRule(scope: CatalogRuleScope): CatalogRule {
    // Match pristine nested controls to their source even after an override was removed and reselected.
    const { data } = mapCatalogAddonForm(entry, {
      ...addon,
      data: {
        ...inherited, name: controls.name.value,
        descriptions: controls.descriptions === descriptions ? initial.data.descriptions : inherited.descriptions,
        prices: controls.prices === prices ? initial.data.prices : inherited.prices,
      },
    });
    const values: CatalogOverrides = selectedFields(data, FIELDS);
    const addonPolicy = selectedFields(data.addonPolicy, POLICY);
    if (Object.keys(addonPolicy).length) values.addonPolicy = addonPolicy;
    return {
      id: form.controls.id.value, addonId: addon.id, categoryId: scope.categoryId, productId: scope.productId,
      data: { archived: false, overrides: values },
    };
  }

  function pendingRule(scope: CatalogRuleScope): CatalogRule | 'invalid' | 'mappingError' | null {
    if (form.pristine || form.disabled) return null;
    if (form.invalid) return 'invalid';

    try {
      const mapped = mapRule(scope);
      return saved && equalJson(mapped.data.overrides, overrides) ? null : mapped;
    } catch {
      return 'mappingError';
    }
  }

  syncFields();
  return {
    form, inherited, changeFields, syncFields, syncIncluded, selected, pendingRule,
    get savedDescriptions() { return controls.descriptions === descriptions ? overrides.descriptions ?? [] : []; },
  };
}

export type CatalogRuleForm = ReturnType<typeof createCatalogRuleForm>;
