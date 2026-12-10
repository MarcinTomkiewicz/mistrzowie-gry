import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChild, input, type TemplateRef } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';

import {
  type CatalogMeetingsForm, syncCatalogMeetingsForm,
} from '../../../core/factories/commercial-catalog/catalog-service-form';
import { CATALOG_MAX_INTEGER } from '../../../core/types/commercial-catalog';
import { CatalogFrequencyFields } from './catalog-frequency-fields';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-meeting-fields',
  imports: [NgTemplateOutlet, ReactiveFormsModule, CheckboxModule, InputNumberModule, SelectModule, CatalogFrequencyFields],
  templateUrl: './catalog-meeting-fields.html',
})
export class CatalogMeetingFields {
  readonly form = input.required<CatalogMeetingsForm>();
  readonly controlId = input.required<string>();
  protected readonly meetingName = contentChild<TemplateRef<unknown>>('meetingName');
  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly maxInteger = CATALOG_MAX_INTEGER;
  protected readonly sync = syncCatalogMeetingsForm;
  protected readonly units = computed(() => catalogOptions(this.i18n.serviceUnits()));
  protected readonly modes = computed(() => catalogOptions(this.i18n.copy().serviceParameters.cooperationModes));
}
