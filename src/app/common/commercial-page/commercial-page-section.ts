import { Component, input } from '@angular/core';

import type { MaterializedPageSection, MaterializedReference } from '../../core/types/commercial-materialized';
import { CommercialPageBlock } from './commercial-page-block';
import { CommercialSectionHeader } from './commercial-section-header';

@Component({
  selector: 'app-commercial-page-section',
  imports: [CommercialPageBlock, CommercialSectionHeader],
  host: { class: 'd-block' },
  templateUrl: './commercial-page-section.html',
})
export class CommercialPageSection {
  readonly section = input.required<MaterializedPageSection>();
  readonly products = input.required<readonly MaterializedReference[]>();
  readonly locale = input.required<string>();
}
