export const PDF_MIME_TYPE = 'application/pdf';

export const PDF_UPLOAD_OPTIONS = {
  mode: 'files',
  accept: PDF_MIME_TYPE,
  clearAfterSelect: true,
  chooseIcon: 'pi pi-report-spy',
  emptyIcon: 'pi pi-report-spy',
} as const;
