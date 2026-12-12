import { afterNextRender, Component, computed, inject, Injector, input, output, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { type FormArray, FormGroupDirective, PristineChangeEvent, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { combineLatest, EMPTY, filter, map, of, startWith, switchMap, tap } from 'rxjs';

import { ItemEditorActions } from '../../../common/item-editor-actions/item-editor-actions';
import { contractSubmission } from '../../../core/domain/client-contracts/contract-values';
import { createContractRowForm, createContractValuesForm, readContractValues, syncContractValuesForm } from '../../../core/factories/contract-values-form.factory';
import { Platform } from '../../../core/services/platform/platform';
import { UiToast } from '../../../core/services/ui-toast/ui-toast';
import type { ContractFormSection } from '../../../core/types/contract-form-sections';
import type { ContractField, ContractFormSubmission, ContractGroup, ContractTemplateConfiguration, ContractValues } from '../../../core/types/contract-template-configuration';
import { moveFormArrayControl } from '../../../core/utils/form-controls';
import { createAdminContractTemplatesI18n } from './admin-contract-templates.i18n';
import { ContractValueFields } from './contract-value-fields';

type ValueSection = { key: string; title?: string; fields: ContractField[]; group?: ContractGroup };
type ContractRows = FormArray<ReturnType<typeof createContractRowForm>>;

@Component({
  selector: 'app-contract-values-form',
  imports: [ReactiveFormsModule, ButtonModule, TooltipModule, ContractValueFields, ItemEditorActions],
  templateUrl: './contract-values-form.html',
  host: { '[inert]': 'locked()', '[attr.aria-disabled]': 'locked()' },
})
export class ContractValuesForm {
  readonly configuration = input.required<ContractTemplateConfiguration>();
  readonly boundaries = input.required<readonly ContractFormSection[]>();
  readonly contractNumber = input.required<string>();
  readonly initialValues = input<ContractValues>();
  readonly busy = input(false);
  readonly locked = input.required<boolean>();
  readonly formId = input('contract-preparation-values');
  readonly submitLabel = input<string | null>(null);
  readonly valuesChange = output<void>();
  readonly submitted = output<ContractFormSubmission>();

  private readonly platform = inject(Platform);
  private readonly injector = inject(Injector);
  private readonly toast = inject(UiToast);
  protected readonly i18n = createAdminContractTemplatesI18n();
  protected readonly formDirective = viewChild(FormGroupDirective);
  private readonly source = computed(() => ({
    configuration: this.configuration(), number: this.contractNumber(), initial: this.initialValues(),
  }));
  protected readonly state = toSignal(toObservable(this.source).pipe(
    switchMap(({ configuration, number, initial }) => {
      if (!this.platform.isBrowser) return EMPTY;
      const form = createContractValuesForm(configuration, number, initial);
      return combineLatest({
        form: of(form),
        resolved: form.valueChanges.pipe(
          tap(() => this.valuesChange.emit()),
          startWith(null),
          map(() => syncContractValuesForm(form, configuration, number)),
        ),
        dirty: form.events.pipe(
          filter((event) => event instanceof PristineChangeEvent),
          map((event) => !event.pristine),
          startWith(form.dirty),
        ),
      });
    }),
  ));

  private readonly partition = computed(() => {
    const configuration = this.configuration();
    const groups = new Map(configuration.groups?.map((group) => [group.id, group]));
    const starts = new Map(this.boundaries().map((boundary) => [boundary.startFieldId, boundary]));
    const sections: ValueSection[] = [];
    let section: ValueSection | undefined;
    for (const field of configuration.fields) {
      const group = field.groupId === undefined ? undefined : groups.get(field.groupId);
      const start = starts.get(field.id);
      if (!section || section.group !== group || start) {
        section = { key: group?.id ?? start?.startFieldId ?? field.id, title: start?.title, fields: [], group };
        sections.push(section);
      }
      if (!group) section.fields.push(field);
    }
    return sections;
  });

  protected readonly sections = computed(() => {
    const visible = new Set(this.state()?.resolved.visible);
    return this.partition().map((section) => section.group ? section :
      { ...section, fields: section.fields.filter((field) => visible.has(field)) })
      .filter((section) => section.group || section.fields.length);
  });
  protected readonly showDataHeading = computed(() => !this.boundaries().length && this.sections().some(({ group }) => !group));

  protected readonly incompleteRows = computed(() => new Set(this.state()?.resolved.issues.flatMap((issue) =>
    issue.kind === 'group' && issue.code === 'incomplete-row' ? [issue.groupId + '/' + issue.ordinal] : [])));

  readonly dirty = computed(() => this.state()?.dirty ?? false);

  protected addRow(rows: ContractRows, group: ContractGroup): void {
    if (this.locked() || rows.length >= group.maxRows) return;
    rows.push(this.newRow(this.configuration(), group));
    rows.markAsDirty();
  }

  protected removeRow(rows: ContractRows, index: number, minRows: number): void {
    if (this.locked() || rows.length <= minRows) return;
    rows.removeAt(index);
    rows.markAsDirty();
  }

  protected moveRow(rows: ContractRows, index: number, direction: -1 | 1): void {
    const target = index + direction;
    if (this.locked() || target < 0 || target >= rows.length) return;
    moveFormArrayControl(rows, index, target);
  }

  protected submit(element: HTMLFormElement): void {
    const state = this.state();
    if (this.locked() || this.busy() || !state) return;
    const { form, resolved } = state;
    form.markAllAsTouched();
    if (form.valid && !resolved.issues.length) {
      this.submitted.emit({ values: readContractValues(form, this.configuration().fields, resolved), render: contractSubmission(resolved) });
      return;
    }

    const copy = this.i18n.preparation();
    this.toast.danger({ summary: form.hasError('contractValuesTooLarge') ? copy.valuesTooLarge : copy.invalidValues });
    afterNextRender(() => {
      const first = element.querySelector<HTMLElement>(
        ':is(input, textarea, [role="combobox"], output, section, fieldset)[aria-invalid="true"]',
      );
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: 'center' });
    }, { injector: this.injector });
  }

  private newRow(configuration: ContractTemplateConfiguration, group: ContractGroup) {
    return createContractRowForm(crypto.randomUUID(), configuration.fields.filter(({ groupId }) => groupId === group.id));
  }
}
