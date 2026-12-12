import type { AbstractControl, ValidationErrors } from '@angular/forms';

import { CONTRACT_TEMPLATE_PDF_MAX_BYTES } from '../configs/client-contracts.config';
import { PDF_MIME_TYPE } from '../configs/pdf-upload.config';

export function contractPdfValidator({ value: file }: AbstractControl<File | null>): ValidationErrors | null {
  return file === null || (
    file.size >= 5 && file.size <= CONTRACT_TEMPLATE_PDF_MAX_BYTES &&
    file.type === PDF_MIME_TYPE && file.name.toLowerCase().endsWith('.pdf')
  ) ? null : { pdf: true };
}
