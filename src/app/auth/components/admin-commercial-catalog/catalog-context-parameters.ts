import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';

import { catalogSelectionPreset } from '../../../core/domain/commercial-catalog/catalog-service-presets';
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
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-context-parameters.html',
})
export class CatalogContextParameters {
  readonly summary = input.required<CatalogParameterSummary>();

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly display = computed(() => {
    const summary = this.summary();
    if (summary.kind === 'resolved') return { values: summary.values, names: null, missing: [] };

    const { duration, participants, meetings, facilitators } = summary.data;
    const presetFor = <K extends CatalogServicePresetKind>(kind: K) => {
      const selection = summary.data[kind];
      return catalogSelectionPreset(summary.presets, kind, selection.presetId ?? selection.mode)?.data;
    };
    const durationPreset = presetFor('duration');
    const participantsPreset = presetFor('participants');
    const meetingsPreset = presetFor('meetings');
    const copy = this.i18n.copy().serviceParameters;
    const label = (mode: CatalogParameterSelection<unknown>['mode'], name?: string) =>
      mode === 'inherit' && name ? `${copy.inherit} - ${name}` : name;
    const missing: CatalogServicePresetKind[] = [];
    if (duration.mode === 'inherit' && !durationPreset) missing.push('duration');
    if (participants.mode === 'inherit' && !participantsPreset) missing.push('participants');
    if (meetings.mode === 'inherit' && !meetingsPreset) missing.push('meetings');
    return {
      missing,
      values: {
        duration: durationPreset?.value ?? duration.value,
        participants: participantsPreset?.value ?? participants.value,
        meetings: meetingsPreset?.value ?? meetings.value,
        facilitators,
      },
      names: {
        duration: label(duration.mode, durationPreset?.name),
        participants: label(participants.mode, participantsPreset?.name),
        meetings: label(meetings.mode, meetingsPreset?.name),
      },
    };
  });
}
