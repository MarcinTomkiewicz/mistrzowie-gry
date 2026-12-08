import type { Font } from '@pdf-lib/fontkit';
import type { PDFFont } from 'pdf-lib';

import type { ContractConfiguration } from './contract-template';
import type { ContractArea, ContractPage, ContractValueIssue } from './contract-template-configuration';

export type CatalogContractTemplate = {
  readonly original_filename: string;
  readonly revision: ContractConfiguration;
} & (
  | { readonly pdfBytes: ArrayBuffer; readonly pages: ContractPage[] }
  | { readonly pdfBytes?: never; readonly pages?: never }
);

export type VerifiedContractTemplate = Extract<CatalogContractTemplate, { readonly pdfBytes: ArrayBuffer }>;

export type ContractTemplateLoadResult =
  | { readonly status: 'no-active-template' }
  | { readonly status: 'invalid-configuration' }
  | { readonly status: 'ready'; readonly snapshot: VerifiedContractTemplate };

export type ContractPdfFillErrorCode =
  | 'invalid-value'
  | 'invalid-font'
  | 'unsupported-character'
  | 'text-overflow';

export type ContractPdfFieldError = {
  readonly fieldId: string;
  readonly code: ContractPdfFillErrorCode;
  readonly placementIndex: number;
};

export type ContractLayoutErrorCode = 'output-pages' | 'output-size' | 'page-number';

export type ContractPdfFillResult =
  | { readonly status: 'filled'; readonly pdf: Blob }
  | { readonly status: 'missing-data' }
  | { readonly status: 'invalid-values'; readonly issues: readonly ContractValueIssue[] }
  | { readonly status: 'invalid-layout'; readonly code: ContractLayoutErrorCode; readonly page?: number }
  | { readonly status: 'invalid-fields'; readonly errors: readonly ContractPdfFieldError[] };

export type GeometryChange = { index: number | null; area: ContractArea; page: number };

export type ContractPdfTextLayout = {
  readonly size: number;
  readonly lines: readonly { text: string; x: number; y: number }[];
};

export type EmbeddedFont = { font: Font; pdfFont: PDFFont };
