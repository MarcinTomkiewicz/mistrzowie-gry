import type { FormControl } from '@angular/forms';

import type { CommercialPositionedItem } from '../types/commercial-page-builder';
import { compareByPosition } from '../utils/compare-by-position';

type PositionedForm = { controls: { id: FormControl<string> } };

// The editor displays position order. Preserve the stored array order as well as sparse
// positions when the user has not moved anything. A move exchanges the existing slots.
export function mapCommercialItems<F extends PositionedForm, T extends CommercialPositionedItem>(
  controls: readonly F[],
  original: readonly T[],
  map: (form: F, position: number, previous: T | undefined) => T,
): T[] {
  const previous = new Map(original.map((item, index) => [item.id, { item, index }]));
  const ids = new Set(controls.map(form => form.controls.id.value));
  const slots = original.filter(item => ids.has(item.id)).sort(compareByPosition);
  const last = slots.at(-1)?.position ?? 0;
  const moved = slots.some((item, index) => controls[index].controls.id.value !== item.id);
  const result = controls.map((form, index) => {
    const position = slots[index]?.position ?? last + (index - slots.length + 1) * 10;
    return map(form, position, previous.get(form.controls.id.value)?.item);
  });
  const order = (item: T) => previous.get(item.id)?.index ?? original.length;
  return moved ? result : result.sort((a, b) => order(a) - order(b));
}
