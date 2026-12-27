import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';

import { AdminApiService } from '../../../core/admin/admin-api.service';
import { getAuthErrorMessage, mapAuthHttpError } from '../../../core/auth/auth-http.util';
import { formatEventDateRange } from '../../../core/events/event-date-range';
import { AdminEventListItem } from '../../../core/models/admin.model';
import { EventStatus } from '../../../core/models/event.model';
import { USER_HOME_ROUTE } from '../../../core/routing/app-routes';

@Component({
  selector: 'app-admin-events',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatFormFieldModule,
    MatSelectModule,
  ],
  templateUrl: './admin-events.component.html',
  styleUrl: './admin-events.component.scss',
})
export class AdminEventsComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);

  readonly displayedColumns = [
    'name',
    'organizer',
    'status',
    'startsAt',
    'place',
    'platformFee',
    'updatedAtUtc',
    'actions',
  ];

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly items = signal<AdminEventListItem[]>([]);
  readonly total = signal(0);
  readonly statusFilter = signal<EventStatus | ''>('');
  readonly feeDrafts = signal<Record<string, string>>({});
  readonly savingFeeId = signal<string | null>(null);

  readonly statusOptions: Array<{ value: EventStatus | ''; label: string }> = [
    { value: '', label: 'Todos' },
    { value: 'Draft', label: 'Rascunho' },
    { value: 'PendingReview', label: 'Em análise' },
    { value: 'Published', label: 'Publicado' },
    { value: 'Closed', label: 'Encerrado' },
    { value: 'Cancelled', label: 'Cancelado' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  dateRange(row: AdminEventListItem): string {
    return formatEventDateRange(row.startsAt, row.endsAt);
  }

  onStatusChange(value: EventStatus | ''): void {
    this.statusFilter.set(value);
    void this.load();
  }

  openEventRoute(id: string): string {
    return `${USER_HOME_ROUTE}/eventos/${id}`;
  }

  statusLabel(status: EventStatus): string {
    return this.statusOptions.find((o) => o.value === status)?.label ?? status;
  }

  feeDraft(row: AdminEventListItem): string {
    return this.feeDrafts()[row.id] ?? this.formatFee(row.platformFeePercent);
  }

  onFeeInput(id: string, value: string): void {
    this.feeDrafts.update((current) => ({ ...current, [id]: value }));
  }

  async saveFee(row: AdminEventListItem): Promise<void> {
    if (this.savingFeeId()) {
      return;
    }

    const parsed = Number(this.feeDraft(row).replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      this.errorMessage.set('A porcentagem da plataforma deve estar entre 0 e 100.');
      this.successMessage.set(null);
      return;
    }

    this.savingFeeId.set(row.id);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    try {
      const saved = await firstValueFrom(this.adminApi.updatePlatformFee(row.id, parsed)).catch((err) =>
        mapAuthHttpError(err, 'Não foi possível salvar a porcentagem.')
      );
      this.items.update((list) =>
        list.map((item) =>
          item.id === row.id ? { ...item, platformFeePercent: saved.platformFeePercent } : item
        )
      );
      this.feeDrafts.update((current) => ({
        ...current,
        [row.id]: this.formatFee(saved.platformFeePercent),
      }));
      this.successMessage.set(`Porcentagem de "${row.name}" salva: ${this.formatFee(saved.platformFeePercent)}%.`);
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.savingFeeId.set(null);
    }
  }

  private formatFee(value: number | undefined): string {
    const percent = value ?? 3;
    return Number.isInteger(percent) ? String(percent) : percent.toFixed(2).replace(/\.?0+$/, '');
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    try {
      const status = this.statusFilter();
      const page = await firstValueFrom(
        this.adminApi.listEvents({
          status: status || null,
          skip: 0,
          take: 50,
          sort: '-updatedAtUtc',
        })
      ).catch((err) => mapAuthHttpError(err, 'Não foi possível listar os eventos.'));

      this.items.set(page.items);
      this.total.set(page.total);
      this.feeDrafts.set(
        Object.fromEntries(page.items.map((item) => [item.id, this.formatFee(item.platformFeePercent)]))
      );
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
      this.items.set([]);
      this.total.set(0);
    } finally {
      this.loading.set(false);
    }
  }
}
