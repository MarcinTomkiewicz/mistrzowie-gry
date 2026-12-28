import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  type ControlValueAccessor,
  FormControl,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { InputTextModule } from 'primeng/inputtext';
import { IChipPickerOption } from '../../core/interfaces/i-chip-picker';

@Component({
  selector: 'app-chip-picker',
  standalone: true,
  imports: [InputTextModule, ReactiveFormsModule],
  templateUrl: './chip-picker.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './chip-picker.scss',
})
export class ChipPicker implements ControlValueAccessor {
  readonly options = input.required<IChipPickerOption[]>();

  readonly maxSelected = input<number>(Infinity);
  readonly searchable = input<boolean>(false);
  readonly searchPlaceholder = input<string>('');
  readonly emptyLabel = input<string>('');

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  private readonly term = toSignal(this.searchControl.valueChanges, {
    initialValue: this.searchControl.value,
  });
  private readonly searchStatus = toSignal(this.searchControl.statusChanges, {
    initialValue: this.searchControl.status,
  });
  private readonly selected = signal<readonly string[]>([]);
  private change: (value: string[]) => void = () => undefined;
  private touched: () => void = () => undefined;

  readonly filteredOptions = computed(() => {
    const normalizedTerm = this.term().trim().toLowerCase();
    const options = this.options();

    if (!this.searchable() || !normalizedTerm) {
      return options;
    }

    return options.filter((option) => {
      const haystack = [option.label, option.searchText ?? '']
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalizedTerm);
    });
  });

  constructor() {
    inject(NgControl, { self: true }).valueAccessor = this;
  }

  writeValue(value: readonly string[]): void {
    this.selected.set(value);
  }

  registerOnChange(change: (value: string[]) => void): void {
    this.change = change;
  }

  registerOnTouched(touched: () => void): void {
    this.touched = touched;
  }

  setDisabledState(disabled: boolean): void {
    if (disabled) {
      this.searchControl.disable();
    } else {
      this.searchControl.enable();
    }
  }

  isSelected(optionId: string): boolean {
    return this.selected().includes(optionId);
  }

  isOptionDisabled(optionId: string): boolean {
    if (this.searchStatus() === 'DISABLED') {
      return true;
    }

    const selected = this.selected();

    return selected.length >= this.maxSelected() && !selected.includes(optionId);
  }

  toggle(optionId: string): void {
    if (this.isOptionDisabled(optionId)) {
      return;
    }

    const selected = this.selected();
    const next = selected.includes(optionId)
      ? selected.filter((id) => id !== optionId)
      : [...selected, optionId];

    this.selected.set(next);
    this.change(next);
    this.touched();
  }

  resolveClassNames(option: IChipPickerOption): string[] {
    const isSelected = this.isSelected(option.id);

    return [
      'tag-badge',
      'chip-picker__chip',
      isSelected
        ? (option.selectedClassName ?? 'tag-badge--arcane')
        : (option.unselectedClassName ?? 'tag-badge--muted'),
      this.isOptionDisabled(option.id) ? 'chip-picker__chip--disabled' : '',
      isSelected ? 'chip-picker__chip--selected' : '',
    ].filter(Boolean);
  }

  resolveIconClassNames(option: IChipPickerOption): string[] {
    return ['chip-picker__icon', option.iconClassName ?? ''].filter(Boolean);
  }
}
