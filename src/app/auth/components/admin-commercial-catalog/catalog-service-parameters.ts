import { Component, computed, input, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';

import { defaultCatalogPreset, getCatalogServicePresets } from '../../../core/domain/commercial-catalog/catalog-service-presets';
import {
  type CatalogServiceParametersForm, syncCatalogFacilitatorFields, updateCatalogServiceSelection,
} from '../../../core/factories/commercial-catalog/catalog-service-parameter-form';
import { createCommonDurationUnitI18n } from '../../../core/translations/common.i18n';
import type { CatalogServicePreset, CatalogServicePresetKind } from '../../../core/types/catalog-service-parameters';
import { CATALOG_MAX_INTEGER } from '../../../core/types/commercial-catalog';
import { CatalogMeetingFields } from './catalog-meeting-fields';
import { CatalogRangeFields } from './catalog-range-fields';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-service-parameters',
  imports: [ReactiveFormsModule, InputNumberModule, SelectModule, CatalogMeetingFields, CatalogRangeFields],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-service-parameters.html',
})
export class CatalogServiceParameters {
  readonly form = input.required<CatalogServiceParametersForm>();
  readonly presets = input.required<readonly CatalogServicePreset[]>();

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly durationUnit = createCommonDurationUnitI18n();
  protected readonly maxInteger = CATALOG_MAX_INTEGER;
  protected readonly syncFacilitatorFields = syncCatalogFacilitatorFields;
  protected readonly facilitatorModes = computed(() => {
    const { exact, minimum, maximum, range, unspecified } = this.i18n.values();
    return catalogOptions({ exact, minimum, maximum, range, unspecified });
  });
  protected readonly defaults = computed(() => ({
    duration: defaultCatalogPreset(this.presets(), 'duration')?.data.name,
    participants: defaultCatalogPreset(this.presets(), 'participants')?.data.name,
    meetings: defaultCatalogPreset(this.presets(), 'meetings')?.data.name,
  }));
  protected readonly options = computed(() => ({
    duration: this.presetOptions('duration'),
    participants: this.presetOptions('participants'),
    meetings: this.presetOptions('meetings'),
  }));

  protected update(kind: CatalogServicePresetKind): void {
    updateCatalogServiceSelection(this.form(), kind, this.presets());
  }

  private presetOptions(kind: CatalogServicePresetKind) {
    const { inherit, custom } = this.i18n.copy().serviceParameters;
    const presets = getCatalogServicePresets(this.presets(), kind)
      .filter(({ data }) => !data.archived)
      .map(({ id, data }) => ({ value: id, label: data.name }));
    return [
      { value: 'inherit', label: inherit },
      ...presets,
      { value: 'custom', label: custom },
      { value: 'not_applicable', label: this.i18n.values().notApplicable },
    ];
  }
}
