import type { createCommercialPageI18n } from '../../translations/commercial-pages.i18n';
import type { createCommercialPricingI18n } from '../../translations/commercial-pricing.i18n';
import type { MaterializedFieldKey, MaterializedPrice, MaterializedReference } from '../../types/commercial-materialized';
import type { CommercialLayoutField } from '../../types/commercial-page-builder';
import type { CommercialPriceGroup, CommercialProductFieldPresentation } from '../../types/commercial-page-presentation';
import { formatDuration } from '../../utils/duration-format';

export function commercialDescription(product: MaterializedReference, id: string | null) {
  if (id === null) return null;
  const description = product.data.descriptions.find(entry => entry.id === id);
  if (!description) throw new TypeError(`Missing commercial description: ${id}`);
  return description.content;
}

export function commercialFieldPresentation(
  product: MaterializedReference,
  field: CommercialLayoutField,
  page: ReturnType<typeof createCommercialPageI18n>,
  pricing: ReturnType<typeof createCommercialPricingI18n>,
  locale: string,
): CommercialProductFieldPresentation | null {
  const { duration, participants, meetings, facilitators, settlement } = product.data;
  const text = (value: string | number | null | undefined): CommercialProductFieldPresentation | null =>
    value == null || value === '' ? null : { type: 'text', value: String(value) };

  switch (field.key) {
    case 'name': return text(product.presentationName);
    case 'description': {
      const link = field.descriptionRefs.find(entry => entry.productId === product.id);
      if (!link) throw new TypeError(`Missing description selection: ${product.id}`);
      return { type: 'rich_content', value: commercialDescription(product, link.descriptionId) };
    }
    case 'duration': return text(duration === null ? null : formatDuration(duration, page.productValues().duration, locale));
    case 'participants': return text(participants && pricing.rangeLabel(participants));
    case 'participantsMin':
    case 'participantsMax': {
      const bound = field.key === 'participantsMin' ? participants?.min : participants?.max;
      return text(bound == null ? null : page.productFieldLabel('participants') + ': ' + bound);
    }
    case 'facilitators': return text(facilitators && pricing.rangeLabel(facilitators));
    case 'meetingCount': return text(meetings?.meetingCount);
    case 'frequency': return text(meetings?.frequency && pricing.frequencyLabel(meetings.frequency));
    case 'cooperationLength':
      return text(meetings?.cooperationLength && pricing.cooperationLabel(meetings.cooperationLength));
    case 'meetings': {
      if (!meetings) return null;
      const { meetingCount, frequency, cooperationLength } = meetings;
      return text([
        meetingCount !== null ? page.productFieldLabel('meetingCount') + ': ' + meetingCount : null,
        frequency && pricing.frequencyLabel(frequency),
        cooperationLength && pricing.cooperationLabel(cooperationLength),
      ].filter(Boolean).join(' - '));
    }
    case 'settlement': return text(settlement ?? product.settlementParties.map(party => party.name).join(', '));
    case 'price':
    case 'primaryPrices':
    case 'variantPrices':
    case 'participantPrice':
    case 'facilitatorPrice':
    case 'includedAddons': {
      const groups = commercialPriceGroups(product, field.key);
      return groups.length ? { type: 'prices', value: groups } : null;
    }
  }
}

export function hasCommercialAmount({ price }: MaterializedPrice): boolean {
  return price !== null && ('unit' in price || price.type === 'percentage');
}

export function commercialPriceGroups(product: MaterializedReference, key: MaterializedFieldKey): CommercialPriceGroup[] {
  if (key === 'includedAddons') {
    return product.includedAddons.map(({ id, name, policy, unitDurationMinutes, priceVariant }) => ({
      id, name, policy, unitDurationMinutes, entries: priceVariant ? [priceVariant] : [],
    }));
  }

  const entries = selectPrices(product.data.prices, key);
  const policy = product.data.addonPolicy;
  if (!entries.length && !(key === 'price' && policy)) return [];
  return [{
    id: product.id, name: null, entries, policy, unitDurationMinutes: null, mealPolicies: product.mealPolicies,
  }];
}

function selectPrices(prices: MaterializedPrice[], key: MaterializedFieldKey): MaterializedPrice[] {
  switch (key) {
    case 'price': return prices;
    case 'primaryPrices':
    case 'variantPrices':
      return prices.filter(entry => entry.primary === (key === 'primaryPrices'));
    case 'participantPrice':
    case 'facilitatorPrice':
      return prices.filter(({ price }) => {
        if (!price || !('unit' in price)) return false;
        return key === 'participantPrice' ? price.unit === 'participant'
          : price.unit === 'facilitator' || price.unit === 'facilitator_hour';
      });
    default: return [];
  }
}
