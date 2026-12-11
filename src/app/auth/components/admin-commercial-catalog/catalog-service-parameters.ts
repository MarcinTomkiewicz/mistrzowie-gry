import { Component, computed, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';

import { getCatalogServicePresets } from '../../../core/domain/commercial-catalog/catalog-service-presets';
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
  protected readonly options = computed(() => ({
    duration: this.presetOptions('duration'),
    participants: this.presetOptions('participants'),
    meetings: this.presetOptions('meetings'),
  }));

  protected update(kind: CatalogServicePresetKind): void {
    updateCatalogServiceSelection(this.form(), kind, this.presets());
  }

  private presetOptions(kind: CatalogServicePresetKind) {
    const presets = getCatalogServicePresets(this.presets(), kind)
      .filter(({ data }) => !data.archived)
      .map(({ id, data }) => ({ value: id, label: data.name }));
    return [
      ...presets,
      { value: 'custom', label: this.i18n.copy().serviceParameters.custom },
      { value: 'not_applicable', label: this.i18n.values().notApplicable },
    ];
  }
}
