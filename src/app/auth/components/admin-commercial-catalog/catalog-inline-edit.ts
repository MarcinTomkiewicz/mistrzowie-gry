import { Directive, inject, Input } from '@angular/core';
import { Inplace } from 'primeng/inplace';

@Directive({ selector: 'p-inplace[appCatalogInlineEdit]' })
export class CatalogInlineEdit {
  private readonly editor = inject(Inplace, { self: true });

  // Programmatic edits must also close disabled rows without firing user events.
  @Input({ required: true })
  set appCatalogInlineEdit(active: boolean) {
    this.editor.active.set(active);
  }
}
