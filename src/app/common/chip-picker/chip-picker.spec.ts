import { Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { ChipPicker } from './chip-picker';

@Component({
  imports: [ChipPicker, ReactiveFormsModule],
  template: `
    <app-chip-picker [formControl]="control" [options]="options" [maxSelected]="1" />
  `,
})
class ChipPickerHost {
  readonly control = new FormControl<string[]>([], { nonNullable: true });
  readonly options = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }];
  readonly picker = viewChild.required(ChipPicker);
}

describe('ChipPicker', () => {
  let component: ChipPicker;
  let control: FormControl<string[]>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChipPickerHost],
    }).compileComponents();

    const fixture = TestBed.createComponent(ChipPickerHost);
    await fixture.whenStable();
    component = fixture.componentInstance.picker();
    control = fixture.componentInstance.control;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('respects the selection limit, disabled state and reset of the bound control', () => {
    control.setValue(['a']);
    component.toggle('b');
    expect(control.value).toEqual(['a']);
    expect(control.pristine).toBeTrue();

    component.toggle('a');
    expect(control.value).toEqual([]);
    expect(control.dirty).toBeTrue();
    expect(control.touched).toBeTrue();

    control.disable();
    component.toggle('b');
    expect(control.value).toEqual([]);

    control.enable();
    component.toggle('b');
    expect(control.value).toEqual(['b']);
    control.reset();
    expect(component.isSelected('b')).toBeFalse();
    expect(control.untouched).toBeTrue();
  });
});
