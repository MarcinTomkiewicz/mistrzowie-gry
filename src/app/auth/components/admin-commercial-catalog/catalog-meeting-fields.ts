import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, type TemplateRef, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';

import {
  type CatalogMeetingsForm, syncCatalogMeetingsForm,
} from '../../../core/factories/commercial-catalog/catalog-service-form';
import type { CatalogCooperationLength } from '../../../core/types/catalog-service-parameters';
import { CATALOG_MAX_INTEGER } from '../../../core/types/commercial-catalog';
import { CatalogFrequencyFields } from './catalog-frequency-fields';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-meeting-fields',
  imports: [NgTemplateOutlet, ReactiveFormsModule, CheckboxModule, InputNumberModule, SelectModule, CatalogFrequencyFields],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './catalog-meeting-fields.html',
})
export class CatalogMeetingFields {
  readonly form = input.required<CatalogMeetingsForm>();
  readonly controlId = input.required<string>();
  readonly firstField = input.required<TemplateRef<unknown>>();

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly maxInteger = CATALOG_MAX_INTEGER;
  protected readonly sync = syncCatalogMeetingsForm;
  protected readonly example: CatalogCooperationLength = { mode: 'minimum', count: 1, unit: 'semester' };
  protected readonly units = computed(() => catalogOptions(this.i18n.serviceUnits()));
  protected readonly modes = computed(() => {
    const { exact, minimum } = this.i18n.values();
    return catalogOptions({ exact, minimum });
  });

  protected cooperationLength(): CatalogCooperationLength | null {
    const form = this.form().controls.cooperationLength;
    const { included, value: { mode, count, unit } } = form.getRawValue();
    return included && !form.invalid && mode !== null && count !== null && unit !== null
      ? { mode, count, unit } : null;
  }
}
