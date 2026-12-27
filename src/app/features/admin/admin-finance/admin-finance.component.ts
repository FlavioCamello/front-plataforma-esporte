import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { AdminApiService } from '../../../core/admin/admin-api.service';
import { getAuthErrorMessage, mapAuthHttpError } from '../../../core/auth/auth-http.util';
import { AdminWithdrawal, PlatformFinance } from '../../../core/models/admin.model';
import { USER_HOME_ROUTE } from '../../../core/routing/app-routes';

@Component({
  selector: 'app-admin-finance',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, DatePipe, MatButtonModule, MatIconModule],
  templateUrl: './admin-finance.component.html',
  styleUrl: './admin-finance.component.scss',
})
export class AdminFinanceComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly finance = signal<PlatformFinance | null>(null);
  readonly withdrawals = signal<AdminWithdrawal[]>([]);
  readonly payingId = signal<string | null>(null);

  readonly pendingWithdrawals = computed(() =>
    this.withdrawals().filter((item) => item.status === 'Requested')
  );

  ngOnInit(): void {
    void this.load();
  }

  eventPath(id: string): string {
    return `${USER_HOME_ROUTE}/eventos/${id}/financeiro`;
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

  async markPaid(item: AdminWithdrawal): Promise<void> {
    if (!confirm(`Marcar o saque de ${item.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} de ${item.organizerName} como pago?`)) {
      return;
    }

    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.payingId.set(item.id);
    try {
      const updated = await firstValueFrom(this.adminApi.markWithdrawalPaid(item.id)).catch((err) =>
        mapAuthHttpError(err, 'Não foi possível marcar o saque como pago.')
      );
      this.withdrawals.update((list) => list.map((row) => (row.id === updated.id ? updated : row)));
      this.successMessage.set('Saque marcado como pago.');
      await this.loadFinanceOnly();
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.payingId.set(null);
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const [finance, withdrawals] = await Promise.all([
        firstValueFrom(this.adminApi.getFinance()).catch((err) =>
          mapAuthHttpError(err, 'Não foi possível carregar o financeiro da plataforma.')
        ),
        firstValueFrom(this.adminApi.listWithdrawals()).catch((err) =>
          mapAuthHttpError(err, 'Não foi possível carregar os saques.')
        ),
      ]);
      this.finance.set(finance);
      this.withdrawals.set(withdrawals);
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private async loadFinanceOnly(): Promise<void> {
    try {
      const finance = await firstValueFrom(this.adminApi.getFinance());
      this.finance.set(finance);
    } catch {
      // A lista de saques já foi atualizada; o consolidado pode recarregar depois.
    }
  }
}
