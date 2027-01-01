import { Injectable } from '@angular/core';
import { MatDatepickerIntl } from '@angular/material/datepicker';

@Injectable()
export class DatepickerIntlPt extends MatDatepickerIntl {
  override calendarLabel = 'Calendário';
  override openCalendarLabel = 'Escolher data no calendário';
  override closeCalendarLabel = 'Fechar calendário';
  override prevMonthLabel = 'Mês anterior';
  override nextMonthLabel = 'Próximo mês';
  override prevYearLabel = 'Ano anterior';
  override nextYearLabel = 'Próximo ano';
  override prevMultiYearLabel = '21 anos anteriores';
  override nextMultiYearLabel = 'Próximos 21 anos';
  override switchToMonthViewLabel = 'Escolher mês e ano';
  override switchToMultiYearViewLabel = 'Escolher o ano';

  override formatYearRange(start: string, end: string): string {
    return `${start} – ${end}`;
  }

  override formatYearRangeLabel(start: string, end: string): string {
    return `Anos de ${start} a ${end}`;
  }
}
