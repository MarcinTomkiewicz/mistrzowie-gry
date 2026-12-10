import {
  CATALOG_MAX_SETTLEMENT_PARTY_NAME,
  type CatalogDocument, type CatalogSettlementParty, type CatalogSettlementPartyReference,
} from '../../types/commercial-catalog';

export function isCatalogSettlementPartyName(name: string): boolean {
  return name.length > 0 && name === name.trim() && [...name].length <= CATALOG_MAX_SETTLEMENT_PARTY_NAME &&
    !/\p{Cc}/u.test(name);
}

export function hasDuplicateActiveSettlementPartyNames(parties: readonly CatalogSettlementParty[]): boolean {
  const activeNames = parties.filter(({ data }) => !data.archived)
    .map(({ data }) => data.name.trim().toLowerCase()).filter(Boolean);
  return new Set(activeNames).size !== activeNames.length;
}

export function compareCatalogSettlementParties(a: CatalogSettlementParty, b: CatalogSettlementParty): number {
  return a.data.position - b.data.position || a.id.localeCompare(b.id);
}

export function getCatalogSettlementPartyReferences(
  parties: readonly CatalogSettlementParty[],
  ids: readonly string[],
): CatalogSettlementPartyReference[] {
  const selected = new Set(ids);
  return parties.filter(({ id }) => selected.has(id))
    .sort(compareCatalogSettlementParties)
    .map(({ id, data }) => ({ id, name: data.name }));
}

export function hasActiveSettlementPartyReferences(draft: CatalogDocument, partyId: string): boolean {
  return draft.items.some(({ data }) => !data.archived && data.settlementPartyIds.includes(partyId)) ||
    draft.rules.some(({ data }) => !data.archived && data.overrides.settlementPartyIds?.includes(partyId));
}
