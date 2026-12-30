import { CurrencyPipe, DatePipe, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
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
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly finance = signal<PlatformFinance | null>(null);
  readonly withdrawals = signal<AdminWithdrawal[]>([]);
  readonly payingId = signal<string | null>(null);
  readonly downloadingId = signal<string | null>(null);
  readonly selectedReceipts = signal<Record<string, File>>({});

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

  selectedReceiptName(id: string): string | null {
    return this.selectedReceipts()[id]?.name ?? null;
  }

  onReceiptSelected(id: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.selectedReceipts.update((current) => {
      const next = { ...current };
      if (file) {
        next[id] = file;
      } else {
        delete next[id];
      }
      return next;
    });
  }

  async markPaid(item: AdminWithdrawal): Promise<void> {
    const receipt = this.selectedReceipts()[item.id];
    const receiptHint = receipt ? ` com o comprovante ${receipt.name}` : '';
    if (
      !confirm(
        `Marcar o saque de ${item.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} de ${item.organizerName} como pago${receiptHint}?`
      )
    ) {
      return;
    }

    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.payingId.set(item.id);
    try {
      let updated = await firstValueFrom(this.adminApi.markWithdrawalPaid(item.id)).catch((err) =>
        mapAuthHttpError(err, 'Não foi possível marcar o saque como pago.')
      );
      if (receipt) {
        updated = await firstValueFrom(this.adminApi.attachWithdrawalReceipt(item.id, receipt)).catch(
          (err) => mapAuthHttpError(err, 'Saque marcado como pago, mas o comprovante não foi enviado.')
        );
      }
      this.replaceWithdrawal(updated);
      this.clearReceipt(item.id);
      this.successMessage.set(
        updated.hasReceipt ? 'Saque marcado como pago com comprovante.' : 'Saque marcado como pago.'
      );
      await this.loadFinanceOnly();
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
      await this.load();
    } finally {
      this.payingId.set(null);
    }
  }

  async attachReceipt(item: AdminWithdrawal): Promise<void> {
    const receipt = this.selectedReceipts()[item.id];
    if (!receipt) {
      this.errorMessage.set('Escolha o comprovante do saque.');
      return;
    }

    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.payingId.set(item.id);
    try {
      const updated = await firstValueFrom(
        this.adminApi.attachWithdrawalReceipt(item.id, receipt)
      ).catch((err) => mapAuthHttpError(err, 'Não foi possível enviar o comprovante.'));
      this.replaceWithdrawal(updated);
      this.clearReceipt(item.id);
      this.successMessage.set('Comprovante enviado.');
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.payingId.set(null);
    }
  }

  async downloadReceipt(item: AdminWithdrawal): Promise<void> {
    this.errorMessage.set(null);
    this.downloadingId.set(item.id);
    try {
      const response = await firstValueFrom(this.adminApi.downloadWithdrawalReceipt(item.id)).catch(
        (err) => mapAuthHttpError(err, 'Não foi possível baixar o comprovante.')
      );
      this.saveReceipt(response, item.receiptFileName || 'comprovante-saque');
    } catch (error) {
      this.errorMessage.set(await receiptErrorMessage(error));
    } finally {
      this.downloadingId.set(null);
    }
  }

  private replaceWithdrawal(updated: AdminWithdrawal): void {
    this.withdrawals.update((list) => list.map((row) => (row.id === updated.id ? updated : row)));
  }

  private clearReceipt(id: string): void {
    this.selectedReceipts.update((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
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
