import {
  dateBrToLocalDate,
  formatDateBr,
  joinLocalDateTime,
  maskDateBr,
  maskTimeBr,
  splitLocalDateTime,
} from './datetime-local.util';

describe('datetime-local.util', () => {
  it('mostra data e hora no formato brasileiro', () => {
    expect(splitLocalDateTime('2027-01-24T07:00')).toEqual({
      date: '24/01/2027',
      time: '07:00',
    });
  });

  it('grava de volta o valor interno do formulário', () => {
    expect(joinLocalDateTime('24/01/2027', '07:00')).toBe('2027-01-24T07:00');
  });

  it('aplica máscara enquanto digita', () => {
    expect(maskDateBr('24012027')).toBe('24/01/2027');
    expect(maskTimeBr('0700')).toBe('07:00');
  });

  it('recusa data inexistente', () => {
    expect(joinLocalDateTime('31/02/2027', '07:00')).toBe('');
  });

  it('converte a data digitada para o calendário e de volta', () => {
    const picked = dateBrToLocalDate('24/01/2027');
    expect(picked).toEqual(new Date(2027, 0, 24));
    expect(formatDateBr(picked!)).toBe('24/01/2027');
    expect(dateBrToLocalDate('31/02/2027')).toBeNull();
  });
});
