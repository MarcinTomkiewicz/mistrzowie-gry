import type { ContractLayoutErrorCode } from '../../types/contract-pdf';
import type { ContractLayout, ContractPageNumber, ResolvedContractValues } from '../../types/contract-template-configuration';

export class ContractLayoutError extends Error {
  constructor(readonly code: ContractLayoutErrorCode, readonly page?: number, cause?: unknown) {
    super(code, { cause });
  }
}

export type ContractLayoutPage = {
  sourceIndex: number;
  firstRowIndex: number;
  pageNumber: ContractPageNumber | null;
};

export function planContractLayout(layout: ContractLayout, groups: ResolvedContractValues['groups']): ContractLayoutPage[] {
  const pages = layout.pages.flatMap(({ repeat, pageNumber }, sourceIndex) => {
    if (repeat === null) return [{ sourceIndex, firstRowIndex: 0, pageNumber }];
    const group = groups.get(repeat.groupId);
    const count = group?.error === null ? group.rows.length : 0;
    return Array.from({ length: Math.ceil(count / repeat.capacity) }, (_, index) => ({
      sourceIndex, firstRowIndex: index * repeat.capacity, pageNumber,
    }));
  });
  if (pages.length > layout.maxOutputPages) throw new ContractLayoutError('output-pages');
  return pages;
}
