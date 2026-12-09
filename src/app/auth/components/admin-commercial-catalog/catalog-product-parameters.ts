import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';

import type { CatalogProductForm } from '../../../core/factories/commercial-catalog/catalog-entry-form';
import { CATALOG_MAX_INTEGER } from '../../../core/types/commercial-catalog';
import { catalogOptions, createCommercialCatalogI18n } from './commercial-catalog.i18n';

@Component({
  selector: 'app-catalog-product-parameters',
  imports: [NgTemplateOutlet, ReactiveFormsModule, InputNumberModule, SelectModule],
  templateUrl: './catalog-product-parameters.html',
})
export class CatalogProductParameters {
  readonly form = input.required<CatalogProductForm>();

  protected readonly i18n = createCommercialCatalogI18n();
  protected readonly maxInteger = CATALOG_MAX_INTEGER;
  protected readonly options = computed(() => {
    return {
      duration: catalogOptions(this.i18n.durationModes()),
      sessions: catalogOptions(this.i18n.sessionModes()),
      frequency: catalogOptions(this.i18n.frequencyModes()),
      cooperation: catalogOptions(this.i18n.cooperationModes()),
    };
  });

  protected clearInactiveValues(): void {
    const fields = this.form().controls;
    if (fields.durationMode.value !== 'custom') fields.durationMinutes.reset();
    if (fields.participantsMode.value !== 'custom') {
      fields.participantsMin.reset();
      fields.participantsMax.reset();
      fields.participantsPerFacilitatorMax.reset();
    }
    if (fields.sessionsMode.value === 'not_applicable') fields.sessionsCount.reset();
    if (fields.frequencyMode.value === 'one_time' || fields.frequencyMode.value === 'not_applicable') {
      fields.frequencyCount.reset();
    }
    if (fields.cooperationLengthMode.value === 'one_time' || fields.cooperationLengthMode.value === 'not_applicable') {
      fields.cooperationLengthSemesters.reset();
    }
  }
}
