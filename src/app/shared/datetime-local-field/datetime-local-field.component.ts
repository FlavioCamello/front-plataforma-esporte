import { afterNextRender, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { ControlValueAccessor, FormControl, NgControl, ReactiveFormsModule } from '@angular/forms';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerIntl, MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { DatepickerIntlPt } from './datepicker-intl-pt';

import {
  dateBrToLocalDate,
  formatDateBr,
  joinLocalDateTime,
  maskDateBr,
  maskTimeBr,
  parseDateBr,
  parseTimeBr,
  splitLocalDateTime,
} from './datetime-local.util';

registerLocaleData(localePt, 'pt-BR');

/** Data `dd/mm/aaaa` digitável ou escolhida no calendário + horário 24h. O valor do form continua `yyyy-MM-ddTHH:mm`. */
@Component({
  selector: 'app-datetime-local-field',
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatDatepickerModule],
  providers: [
    provideNativeDateAdapter(),
    { provide: MAT_DATE_LOCALE, useValue: 'pt-BR' },
    { provide: MatDatepickerIntl, useClass: DatepickerIntlPt },
  ],
  templateUrl: './datetime-local-field.component.html',
  styleUrl: './datetime-local-field.component.scss',
})
export class DatetimeLocalFieldComponent implements ControlValueAccessor {
  readonly label = input('Data e horário');
  readonly hint = input<string | null>(null);
  readonly required = input(false);

  readonly dateText = signal('');
  readonly timeText = signal('');
  readonly disabled = signal(false);
  readonly touchUi = signal(false);
  readonly pickerControl = new FormControl<Date | null>(null);

  private readonly ngControl = inject(NgControl, { optional: true, self: true });
  private readonly destroyRef = inject(DestroyRef);
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor() {
    if (this.ngControl) {
      this.ngControl.valueAccessor = this;
    }
    afterNextRender(() => {
      const media = window.matchMedia('(max-width: 768px)');
      const syncTouchUi = () => this.touchUi.set(media.matches);
      syncTouchUi();
      media.addEventListener('change', syncTouchUi);
      this.destroyRef.onDestroy(() => media.removeEventListener('change', syncTouchUi));
    });
  }

  writeValue(value: string | null): void {
    const parts = splitLocalDateTime(value);
    this.dateText.set(parts.date);
    this.timeText.set(parts.time);
    this.syncPicker();
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
    if (isDisabled) {
      this.pickerControl.disable({ emitEvent: false });
    } else {
      this.pickerControl.enable({ emitEvent: false });
    }
  }

  onDateInput(raw: string): void {
    this.dateText.set(maskDateBr(raw));
    this.syncPicker();
    this.emitValue();
  }

  onDatePicked(value: Date | null): void {
    if (!value) {
      return;
    }
    this.dateText.set(formatDateBr(value));
    this.pickerControl.setValue(value, { emitEvent: false });
    this.emitValue();
    this.markTouched();
  }

  onTimeInput(raw: string): void {
    this.timeText.set(maskTimeBr(raw));
    this.emitValue();
  }

  markTouched(): void {
    this.onTouched();
  }

  dateInvalid(): boolean {
    const date = this.dateText().trim();
    if (!date) {
      return this.showRequiredError();
    }
    return this.isTouched() && parseDateBr(date) === null;
  }

  timeInvalid(): boolean {
    const time = this.timeText().trim();
    if (!time) {
      return this.showRequiredError();
    }
    return this.isTouched() && parseTimeBr(time) === null;
  }

  private showRequiredError(): boolean {
    return this.required() && this.isTouched();
  }

  private isTouched(): boolean {
    return this.ngControl?.touched === true;
  }

  private syncPicker(): void {
    this.pickerControl.setValue(dateBrToLocalDate(this.dateText()), { emitEvent: false });
  }

  private emitValue(): void {
    this.onChange(joinLocalDateTime(this.dateText(), this.timeText()));
  }
}
