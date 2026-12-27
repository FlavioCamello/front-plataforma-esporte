import { CurrencyPipe, DatePipe, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Subscription, debounceTime, firstValueFrom } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { getAuthErrorMessage, mapAuthHttpError } from '../../../../core/auth/auth-http.util';
import { EventsApiService } from '../../../../core/events/events-api.service';
import { EventDetail } from '../../../../core/models/event.model';
import {
  EventRegistrationAggregatesDto,
  EventRegistrationDto,
  RegistrationStatus,
} from '../../../../core/models/registration.model';
import { RegistrationsApiService } from '../../../../core/registrations/registrations-api.service';
import { USER_HOME_ROUTE } from '../../../../core/routing/app-routes';

@Component({
  selector: 'app-event-registrations',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    DatePipe,
    CurrencyPipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
  ],
  templateUrl: './event-registrations.component.html',
  styleUrl: './event-registrations.component.scss',
})
export class EventRegistrationsComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly eventsApi = inject(EventsApiService);
  private readonly registrationsApi = inject(RegistrationsApiService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);

  readonly homeRoute = USER_HOME_ROUTE;
  readonly isAdmin = computed(() => this.auth.currentUser()?.accountType === 'Admin');
  readonly myEventsRoute = computed(() =>
    this.isAdmin() ? `${USER_HOME_ROUTE}/admin/eventos` : `${USER_HOME_ROUTE}/eventos`
  );
  readonly displayedColumns = [
    'athleteName',
    'status',
    'proofName',
    'categoryName',
    'shirtSize',
    'answers',
    'priceSnapshot',
    'athletePhone',
    'athleteEmail',
    'createdAt',
  ];

  readonly loading = signal(true);
  readonly exporting = signal<'csv' | 'pdf' | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly event = signal<EventDetail | null>(null);
  readonly items = signal<EventRegistrationDto[]>([]);
  readonly total = signal(0);
  readonly aggregates = signal<EventRegistrationAggregatesDto | null>(null);

  readonly filters = this.fb.nonNullable.group({
    q: [''],
    proofId: [''],
    categoryId: [''],
    status: ['' as RegistrationStatus | ''],
  });

  readonly statusOptions: Array<{ value: RegistrationStatus | ''; label: string }> = [
    { value: '', label: 'Todos' },
    { value: 'Confirmed', label: 'Confirmada' },
    { value: 'Pending', label: 'Pendente' },
    { value: 'Cancelled', label: 'Cancelada' },
  ];

  private eventId = '';
  private sub?: Subscription;

  ngOnInit(): void {
    this.eventId = this.route.snapshot.paramMap.get('id') ?? '';
    this.sub = this.filters.valueChanges.pipe(debounceTime(300)).subscribe(() => void this.loadRegs());
    void this.bootstrap();
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  answersLabel(row: EventRegistrationDto): string {
    const items = row.answers ?? [];
    if (items.length === 0) {
      return '—';
    }
    return items.map((a) => `${a.title}: ${a.values.join(', ') || '—'}`).join(' · ');
  }

  statusLabel(status: string): string {
    return this.statusOptions.find((o) => o.value === status)?.label ?? status;
  }

  clearFilters(): void {
    this.filters.reset({ q: '', proofId: '', categoryId: '', status: '' });
  }

  hasActiveFilters(): boolean {
    const v = this.filters.getRawValue();
    return !!(v.q.trim() || v.proofId || v.categoryId || v.status);
  }

  async exportList(format: 'csv' | 'pdf'): Promise<void> {
    if (!this.eventId || this.exporting()) {
      return;
    }

    this.exporting.set(format);
    this.errorMessage.set(null);
    const v = this.filters.getRawValue();

    try {
      const response = await firstValueFrom(
        this.registrationsApi.exportByEvent(this.eventId, format, {
          q: v.q.trim() || null,
          proofId: v.proofId || null,
          categoryId: v.categoryId || null,
          status: v.status || null,
        })
      );
      this.downloadExport(response, format);
    } catch (error) {
      this.errorMessage.set(await this.exportErrorMessage(error));
    } finally {
      this.exporting.set(null);
    }
  }

  private async bootstrap(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const detail = await firstValueFrom(this.eventsApi.getById(this.eventId)).catch((err) =>
        mapAuthHttpError(err, 'Evento não encontrado.')
      );
      this.event.set(detail);
      await this.loadRegs();
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
      this.loading.set(false);
    }
  }

  private async loadRegs(): Promise<void> {
    if (!this.eventId) {
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    const v = this.filters.getRawValue();

    try {
      const page = await firstValueFrom(
        this.registrationsApi.listByEvent(this.eventId, {
          q: v.q.trim() || null,
          proofId: v.proofId || null,
          categoryId: v.categoryId || null,
          status: v.status || null,
          skip: 0,
          take: 100,
          sort: 'createdAt',
        })
      ).catch((err) => mapAuthHttpError(err, 'Não foi possível carregar os inscritos.'));

      this.items.set(page.items);
      this.total.set(page.total);
      this.aggregates.set(page.aggregates);
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
      this.items.set([]);
      this.aggregates.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  private downloadExport(response: HttpResponse<Blob>, format: 'csv' | 'pdf'): void {
    if (!isPlatformBrowser(this.platformId) || !response.body) {
      return;
    }

    const fallback = `inscritos-${this.event()?.slug || 'evento'}.${format}`;
    const fileName = fileNameFromDisposition(response.headers.get('Content-Disposition')) || fallback;
    const url = URL.createObjectURL(response.body);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  private async exportErrorMessage(error: unknown): Promise<string> {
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

    try {
      mapAuthHttpError(error, 'Não foi possível exportar os inscritos.');
    } catch (mapped) {
      return getAuthErrorMessage(mapped);
    }
    return 'Não foi possível exportar os inscritos.';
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
