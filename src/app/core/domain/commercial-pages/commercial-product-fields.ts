import type { createCommercialPageI18n } from '../../translations/commercial-pages.i18n';
import type { createCommercialPricingI18n } from '../../translations/commercial-pricing.i18n';
import type { MaterializedReference } from '../../types/commercial-materialized';
import type { CommercialLayoutField } from '../../types/commercial-page-builder';
import type { CommercialProductFieldPresentation } from '../../types/commercial-page-presentation';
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
  const { prices, duration, participants, meetings, facilitators, settlement } = product.data;
  const text = (value: string | number | null | undefined): CommercialProductFieldPresentation | null =>
    value == null || value === '' ? null : { type: 'text', value: String(value) };

  switch (field.key) {
    case 'name': return text(product.presentationName);
    case 'description': {
      const link = field.descriptionRefs.find(entry => entry.productId === product.id);
      if (!link) throw new TypeError(`Missing description selection: ${product.id}`);
      return { type: 'rich_content', value: commercialDescription(product, link.descriptionId) };
    }
    case 'price': return { type: 'prices', value: prices };
    case 'primaryPrices':
    case 'variantPrices':
      return { type: 'prices', value: prices.filter(entry => entry.primary === (field.key === 'primaryPrices')) };
    case 'participantPrice':
    case 'facilitatorPrice':
      return { type: 'prices', value: prices.filter(({ price }) => {
        if (!price || !('unit' in price)) return false;
        return field.key === 'participantPrice' ? price.unit === 'participant'
          : price.unit === 'facilitator' || price.unit === 'facilitator_hour';
      }) };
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
    case 'includedAddons':
      return product.includedAddons.length ? { type: 'addons' } : null;
  }
}
