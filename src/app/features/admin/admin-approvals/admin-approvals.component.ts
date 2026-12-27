import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { AdminApiService } from '../../../core/admin/admin-api.service';
import { getAuthErrorMessage, mapAuthHttpError } from '../../../core/auth/auth-http.util';
import { formatEventDateRange } from '../../../core/events/event-date-range';
import { AdminEventListItem } from '../../../core/models/admin.model';
import { USER_HOME_ROUTE } from '../../../core/routing/app-routes';

@Component({
  selector: 'app-admin-approvals',
  standalone: true,
  imports: [RouterLink, DatePipe, MatButtonModule, MatIconModule],
  templateUrl: './admin-approvals.component.html',
  styleUrl: './admin-approvals.component.scss',
})
export class AdminApprovalsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly items = signal<AdminEventListItem[]>([]);
  readonly busyId = signal<string | null>(null);
  readonly rejectingId = signal<string | null>(null);
  readonly rejectReason = signal('');

  ngOnInit(): void {
    void this.load();
  }

  dateRange(row: AdminEventListItem): string {
    return formatEventDateRange(row.startsAt, row.endsAt);
  }

  eventPath(id: string): string {
    return `${USER_HOME_ROUTE}/eventos/${id}`;
  }

  previewPath(id: string): string {
    return `${USER_HOME_ROUTE}/eventos/${id}/previa`;
  }

  startReject(id: string): void {
    this.rejectingId.set(id);
    this.rejectReason.set('');
    this.errorMessage.set(null);
  }

  cancelReject(): void {
    this.rejectingId.set(null);
    this.rejectReason.set('');
  }

  async approve(row: AdminEventListItem): Promise<void> {
    if (this.busyId()) {
      return;
    }
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.busyId.set(row.id);
    try {
      await firstValueFrom(this.adminApi.approveEvent(row.id)).catch((err) =>
        mapAuthHttpError(err, 'Não foi possível aprovar o evento.')
      );
      this.successMessage.set(`"${row.name}" aprovado e publicado.`);
      this.cancelReject();
      await this.load();
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.busyId.set(null);
    }
  }

  async confirmReject(row: AdminEventListItem): Promise<void> {
    const reason = this.rejectReason().trim();
    if (this.busyId()) {
      return;
    }
    if (!reason) {
      this.errorMessage.set('Informe o motivo da recusa.');
      return;
    }
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.busyId.set(row.id);
    try {
      await firstValueFrom(this.adminApi.rejectEvent(row.id, reason)).catch((err) =>
        mapAuthHttpError(err, 'Não foi possível recusar o evento.')
      );
      this.successMessage.set(`"${row.name}" recusado e devolvido ao rascunho.`);
      this.cancelReject();
      await this.load();
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.busyId.set(null);
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const page = await firstValueFrom(
        this.adminApi.listEvents({
          status: 'PendingReview',
          skip: 0,
          take: 50,
          sort: '-updatedAtUtc',
        })
      ).catch((err) => mapAuthHttpError(err, 'Não foi possível carregar a fila de aprovação.'));
      this.items.set(page.items);
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
      this.items.set([]);
    } finally {
      this.loading.set(false);
    }
  }
}
