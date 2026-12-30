import {
  CONTRACT_CATALOG_BINDING_KINDS,
  type ContractCatalogBinding,
  type ContractField,
  type ContractFieldKind,
  type ContractTemplateConfiguration,
} from '../../types/contract-template-configuration';
import {
  allowsContractCatalogDefault,
  isContractCatalogBindingList,
} from './contract-catalog-binding-validation';

export function contractCatalogBindingEdit(
  draft: ContractTemplateConfiguration,
  fieldId: string,
) {
  const fields = new Map(draft.fields.map((field) => [field.id, field]));
  const field = fields.get(fieldId);
  if (!field) return null;

  const bindings = draft.catalogBindings ?? [];
  const index = bindings.findIndex((item) => item.fieldId === fieldId);
  const source = index < 0 ? undefined : bindings[index].source;
  const others = bindings.filter((item) => item.fieldId !== fieldId);
  const choices = Object.keys(CONTRACT_CATALOG_BINDING_KINDS).filter(
    (next): next is ContractCatalogBinding['source'] =>
      next !== source &&
      isContractCatalogBindingList(
        [{ fieldId, source: next }, ...others],
        fields,
      ),
  );
  const canRemove = index >= 0 && isContractCatalogBindingList(others, fields);
  const addon = bindings.find(
    (item) =>
      item.source === 'addonId' &&
      fields.get(item.fieldId)?.groupId === field.groupId,
  );
  const acceptsField = (next: ContractField) =>
    isContractCatalogBindingList(bindings, new Map(fields).set(fieldId, next));

  return {
    source,
    choices,
    canRemove,
    needsAddon: field.groupId !== undefined && !addon,
    dynamic:
      !!source && CONTRACT_CATALOG_BINDING_KINDS[source] === 'dynamic_select',
    allowDefault:
      !source ||
      allowsContractCatalogDefault(source, addon && fields.get(addon.fieldId)),
    canToggleRequired:
      source !== 'addonId' ||
      acceptsField({ ...field, required: !field.required }),
    canChangeKind: (kind: ContractFieldKind) =>
      !source ||
      kind === field.kind ||
      (!field.options.length && acceptsField({ ...field, kind })),
    change(
      next: ContractCatalogBinding['source'] | null,
    ): ContractTemplateConfiguration | null {
      if (next === null ? !canRemove : !choices.includes(next)) return null;
      const catalogBindings = next === null ? others : [...bindings];
      if (next !== null) {
        catalogBindings[index < 0 ? bindings.length : index] = {
          fieldId,
          source: next,
        };
      }

      return { ...draft, catalogBindings };
    },
  };
}
