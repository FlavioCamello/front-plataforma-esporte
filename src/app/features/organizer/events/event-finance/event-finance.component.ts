import { CurrencyPipe, DatePipe, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { getAuthErrorMessage, mapAuthHttpError } from '../../../../core/auth/auth-http.util';
import { EventsApiService } from '../../../../core/events/events-api.service';
import { EventDetail } from '../../../../core/models/event.model';
import {
  EventFinanceDto,
  EventPayoutDto,
  FinanceBreakdownDto,
  WithdrawalRequestDto,
} from '../../../../core/models/registration.model';
import { RegistrationsApiService } from '../../../../core/registrations/registrations-api.service';
import { USER_HOME_ROUTE } from '../../../../core/routing/app-routes';

interface FinanceSection {
  key: string;
  title: string;
  icon: string;
  rows: FinanceBreakdownDto[];
}

@Component({
  selector: 'app-event-finance',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    DatePipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  templateUrl: './event-finance.component.html',
  styleUrl: './event-finance.component.scss',
})
export class EventFinanceComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly eventsApi = inject(EventsApiService);
  private readonly registrationsApi = inject(RegistrationsApiService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);

  readonly isAdmin = computed(() => this.auth.currentUser()?.accountType === 'Admin');

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly downloadingId = signal<string | null>(null);
  readonly event = signal<EventDetail | null>(null);
  readonly finance = signal<EventFinanceDto | null>(null);
  readonly payout = signal<EventPayoutDto | null>(null);

  readonly withdrawForm = this.fb.nonNullable.group({
    amount: ['', [Validators.required]],
  });

  eventPath = `${USER_HOME_ROUTE}/eventos`;
  private eventId = '';

  readonly isEmpty = computed(() => {
    const f = this.finance();
    return !!f && f.confirmedCount === 0 && f.pendingCount === 0;
  });

  readonly canWithdraw = computed(() => (this.payout()?.availableAmount ?? 0) > 0);

  readonly sections = computed<FinanceSection[]>(() => {
    const f = this.finance();
    if (!f) {
      return [];
    }
    return [
      { key: 'proof', title: 'Por prova', icon: 'route', rows: f.byProof },
      { key: 'lot', title: 'Por lote', icon: 'local_activity', rows: f.byLot },
      { key: 'category', title: 'Por categoria', icon: 'groups', rows: f.byCategory },
    ].filter((s) => s.rows.length > 0);
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.eventId = id;
    this.eventPath = `${USER_HOME_ROUTE}/eventos/${id}`;
    void this.load(id);
  }

  /** Largura da barra relativa à maior linha do corte (R$; se tudo gratuito, quantidade). */
  barPercent(row: FinanceBreakdownDto, rows: FinanceBreakdownDto[]): number {
    const byAmount = rows.some((r) => r.confirmedAmount + r.pendingAmount > 0);
    const value = (r: FinanceBreakdownDto) =>
      byAmount ? r.confirmedAmount + r.pendingAmount : r.confirmedCount + r.pendingCount;
    const max = Math.max(...rows.map(value));
    return max > 0 ? (value(row) / max) * 100 : 0;
  }

  /** Parte confirmada dentro da barra (o resto é "a receber"). */
  confirmedShare(row: FinanceBreakdownDto, rows: FinanceBreakdownDto[]): number {
    const byAmount = rows.some((r) => r.confirmedAmount + r.pendingAmount > 0);
    const total = byAmount
      ? row.confirmedAmount + row.pendingAmount
      : row.confirmedCount + row.pendingCount;
    const confirmed = byAmount ? row.confirmedAmount : row.confirmedCount;
    return total > 0 ? (confirmed / total) * 100 : 0;
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'Requested':
        return 'Solicitado';
      case 'Paid':
        return 'Pago';
      case 'Cancelled':
        return 'Cancelado';
      default:
        return status;
    }
  }

  async downloadReceipt(item: WithdrawalRequestDto): Promise<void> {
    this.errorMessage.set(null);
    this.downloadingId.set(item.id);
    try {
      const response = await firstValueFrom(
        this.registrationsApi.downloadWithdrawalReceipt(this.eventId, item.id)
      ).catch((err) => mapAuthHttpError(err, 'Não foi possível baixar o comprovante.'));
      this.saveReceipt(response, item.receiptFileName || 'comprovante-saque');
    } catch (error) {
      this.errorMessage.set(await receiptErrorMessage(error));
    } finally {
      this.downloadingId.set(null);
    }
  }

  fillMax(): void {
    const max = this.payout()?.availableAmount ?? 0;
    this.withdrawForm.controls.amount.setValue(max > 0 ? this.formatBrl(max) : '');
  }

  onAmountInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    const formatted = digits ? this.formatBrl(Number(digits) / 100) : '';
    this.withdrawForm.controls.amount.setValue(formatted, { emitEvent: false });
    input.value = formatted;
  }

  async submitWithdrawal(): Promise<void> {
    this.successMessage.set(null);
    this.errorMessage.set(null);

    const payout = this.payout();
    const amount = this.parseBrl(this.withdrawForm.controls.amount.value);

    if (!payout || !Number.isFinite(amount) || amount <= 0) {
      this.errorMessage.set('Informe o valor que deseja sacar.');
      return;
    }
    if (amount > payout.availableAmount) {
      this.errorMessage.set('O valor não pode ser maior que o disponível para saque.');
      return;
    }

    this.submitting.set(true);
    try {
      const updated = await firstValueFrom(
        this.registrationsApi.requestWithdrawal(this.eventId, amount)
      ).catch((err) => mapAuthHttpError(err, 'Não foi possível solicitar o saque.'));
      this.payout.set(updated);
      this.withdrawForm.reset({ amount: '' });
      this.withdrawForm.markAsPristine();
      this.withdrawForm.markAsUntouched();
      this.successMessage.set('Pedido de saque enviado. A plataforma vai analisar o repasse.');
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }

  private formatBrl(amount: number): string {
    return amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  private parseBrl(masked: string): number {
    const digits = masked.replace(/\D/g, '');
    if (!digits) {
      return NaN;
    }
    return Number(digits) / 100;
  }

  private saveReceipt(response: HttpResponse<Blob>, fallback: string): void {
    if (!isPlatformBrowser(this.platformId) || !response.body) {
      return;
    }

    const fileName = fileNameFromDisposition(response.headers.get('Content-Disposition')) || fallback;
    const url = URL.createObjectURL(response.body);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  private async load(id: string): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const [detail, finance, payout] = await Promise.all([
        firstValueFrom(this.eventsApi.getById(id)).catch((err) =>
          mapAuthHttpError(err, 'Evento não encontrado.')
        ),
        firstValueFrom(this.registrationsApi.getFinance(id)).catch((err) =>
          mapAuthHttpError(err, 'Não foi possível carregar o financeiro.')
        ),
        firstValueFrom(this.registrationsApi.getPayout(id)).catch((err) =>
          mapAuthHttpError(err, 'Não foi possível carregar o saldo de saque.')
        ),
      ]);
      this.event.set(detail);
      this.finance.set(finance);
      this.payout.set(payout);
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}

function fileNameFromDisposition(header: string | null): string | null {
  if (!header) {
    return null;
  }
  const utf = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf?.[1]) {
    return decodeURIComponent(utf[1]);
  }
  const ascii = /filename="?([^";]+)"?/i.exec(header);
  return ascii?.[1] ?? null;
}

async function receiptErrorMessage(error: unknown): Promise<string> {
  if (error instanceof HttpErrorResponse && error.error instanceof Blob) {
    try {
      const text = await error.error.text();
      const problem = JSON.parse(text) as { detail?: string };
      if (problem.detail?.trim()) {
        return problem.detail.trim();
      }
    } catch {
      // segue o mapeamento padrão
    }
  }
  return getAuthErrorMessage(error);
}
