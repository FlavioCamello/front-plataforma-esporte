import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { getAuthErrorMessage, mapAuthHttpError } from '../../../../core/auth/auth-http.util';
import { formatEventDateRange } from '../../../../core/events/event-date-range';
import { EventsApiService } from '../../../../core/events/events-api.service';
import { EventListItem, EventStatus, SPORT_TYPE_OPTIONS } from '../../../../core/models/event.model';
import { USER_HOME_ROUTE } from '../../../../core/routing/app-routes';
import { EVENT_STATUS_LABELS } from '../event-sections';

@Component({
  selector: 'app-my-events',
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './my-events.component.html',
  styleUrl: './my-events.component.scss',
})
export class MyEventsComponent implements OnInit {
  private readonly eventsApi = inject(EventsApiService);

  readonly homeRoute = USER_HOME_ROUTE;
  readonly createRoute = `${USER_HOME_ROUTE}/eventos/novo`;

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly items = signal<EventListItem[]>([]);
  readonly total = signal(0);
  readonly statusFilter = signal<EventStatus | ''>('');
  readonly closingId = signal<string | null>(null);
  readonly cancellingId = signal<string | null>(null);

  readonly statusOptions: Array<{ value: EventStatus | ''; label: string }> = [
    { value: '', label: 'Todos' },
    { value: 'Draft', label: 'Rascunho' },
    { value: 'PendingReview', label: 'Em análise' },
    { value: 'Published', label: 'Publicado' },
    { value: 'Closed', label: 'Encerrado' },
    { value: 'Cancelled', label: 'Cancelado' },
  ];

  readonly countLabel = computed(() => {
    if (this.loading()) {
      return 'Carregando…';
    }
    const total = this.total();
    return total === 1 ? '1 evento' : `${total} eventos`;
  });

  readonly emptyTitle = computed(() =>
    this.statusFilter() ? 'Nenhum evento neste status' : 'Você ainda não tem eventos'
  );

  readonly emptyText = computed(() =>
    this.statusFilter()
      ? 'Escolha outro filtro ou volte para Todos.'
      : 'Crie o primeiro e complete capa, provas e preços no painel.'
  );

  ngOnInit(): void {
    void this.load();
  }

  onStatusChange(value: EventStatus | ''): void {
    this.statusFilter.set(value);
    void this.load();
  }

  openEventRoute(id: string): string {
    return `${this.homeRoute}/eventos/${id}`;
  }

  statusLabel(status: EventStatus): string {
    return EVENT_STATUS_LABELS[status] ?? status;
  }

  sportLabel(sportType: string): string {
    return SPORT_TYPE_OPTIONS.find((item) => item.value === sportType)?.label ?? '';
  }

  dateRange(row: EventListItem): string {
    return formatEventDateRange(row.startsAt, row.endsAt);
  }

  placeLine(row: EventListItem): string {
    const cityState = [row.city, row.state].filter(Boolean).join('/');
    return [row.venueName, cityState].filter(Boolean).join(' · ');
  }

  openLabel(status: EventStatus): string {
    return status === 'Draft' ? 'Continuar' : 'Abrir';
  }

  canClose(status: EventStatus): boolean {
    return status === 'Published';
  }

  canCancel(status: EventStatus): boolean {
    return status === 'Draft' || status === 'PendingReview' || status === 'Published' || status === 'Closed';
  }

  isBusy(id: string): boolean {
    return this.closingId() === id || this.cancellingId() === id;
  }

  async close(id: string, name: string): Promise<void> {
    if (!confirm(`Encerrar inscrições de "${name}"? Novas inscrições serão bloqueadas.`)) {
      return;
    }

    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.closingId.set(id);
    try {
      const updated = await firstValueFrom(this.eventsApi.close(id)).catch((err) =>
        mapAuthHttpError(err, 'Não foi possível encerrar as inscrições.')
      );
      this.successMessage.set(`Inscrições de "${updated.name}" encerradas.`);
      await this.load();
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.closingId.set(null);
    }
  }

  async cancel(id: string, name: string): Promise<void> {
    if (
      !confirm(
        `Cancelar o evento "${name}"?\n\nEsta ação não pode ser desfeita. O evento deixará de aparecer publicamente e não poderá ser editado.`
      )
    ) {
      return;
    }

    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.cancellingId.set(id);
    try {
      const updated = await firstValueFrom(this.eventsApi.cancel(id)).catch((err) =>
        mapAuthHttpError(err, 'Não foi possível cancelar o evento.')
      );
      this.successMessage.set(`"${updated.name}" foi cancelado.`);
      await this.load();
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.cancellingId.set(null);
    }
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const status = this.statusFilter();
      const page = await firstValueFrom(
        this.eventsApi.listMine({
          status: status || null,
          skip: 0,
          take: 50,
          sort: '-updatedAtUtc',
        })
      ).catch((err) => mapAuthHttpError(err, 'Não foi possível listar seus eventos.'));

      this.items.set(page.items);
      this.total.set(page.total);
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
      this.items.set([]);
      this.total.set(0);
    } finally {
      this.loading.set(false);
    }
  }
}
