import { Component, computed, input } from '@angular/core';

import { requireCatalogServicePreset } from '../../../core/domain/commercial-catalog/catalog-service-presets';
import type {
  CatalogParameterRange, CatalogParameterSelection, CatalogResolvedParameters, CatalogServicePreset,
  CatalogServicePresetKind, CatalogServiceSelections,
} from '../../../core/types/catalog-service-parameters';
import { createCommercialCatalogI18n } from './commercial-catalog.i18n';

export type CatalogParameterSummary =
  | { kind: 'resolved'; values: CatalogResolvedParameters }
  | {
    kind: 'definition';
    data: CatalogServiceSelections & { facilitators: CatalogParameterRange | null };
    presets: readonly CatalogServicePreset[];
  };

@Component({
  selector: 'app-catalog-context-parameters',
  templateUrl: './catalog-context-parameters.html',
})
export class CatalogContextParameters {
  readonly summary = input.required<CatalogParameterSummary>();

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly display = computed(() => {
    const summary = this.summary();
    if (summary.kind === 'resolved') return { values: summary.values, names: null };

    const { duration, participants, meetings, facilitators } = summary.data;
    const presetFor = <K extends CatalogServicePresetKind>(kind: K, selection: CatalogParameterSelection<unknown>) =>
      selection.mode === 'preset' ? requireCatalogServicePreset(summary.presets, kind, selection.presetId).data : null;
    const durationPreset = presetFor('duration', duration);
    const participantsPreset = presetFor('participants', participants);
    const meetingsPreset = presetFor('meetings', meetings);
    return {
      values: {
        duration: durationPreset?.value ?? duration.value,
        participants: participantsPreset?.value ?? participants.value,
        meetings: meetingsPreset?.value ?? meetings.value,
        facilitators,
      },
      names: {
        duration: durationPreset?.name,
        participants: participantsPreset?.name,
        meetings: meetingsPreset?.name,
      },
    };
  });
}
