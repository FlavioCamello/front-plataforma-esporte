import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  CreateEventRequest,
  EventDetail,
  EventReadiness,
  ListMyEventsParams,
  PagedEventList,
  PreviewLink,
  PublicEventDetail,
  UpdateEventRequest,
} from '../models/event.model';
import {
  EventAssistantSession,
  EventAssistantTranscript,
  EventAssistantTurn,
} from '../models/event-assistant.model';
import { normalizeApiBaseUrl } from '../auth/api-base.util';

@Injectable({ providedIn: 'root' })
export class EventsApiService {
  private readonly baseUrl = normalizeApiBaseUrl(environment.apiUrl);

  constructor(private readonly http: HttpClient) {}

  create(request: CreateEventRequest): Observable<EventDetail> {
    return this.http.post<EventDetail>(`${this.baseUrl}${environment.eventsPath}`, request);
  }

  listMine(params: ListMyEventsParams = {}): Observable<PagedEventList> {
    let httpParams = new HttpParams();
    if (params.status) {
      httpParams = httpParams.set('status', params.status);
    }
    if (params.skip != null) {
      httpParams = httpParams.set('skip', String(params.skip));
    }
    if (params.take != null) {
      httpParams = httpParams.set('take', String(params.take));
    }
    if (params.sort) {
      httpParams = httpParams.set('sort', params.sort);
    }

    return this.http.get<PagedEventList>(`${this.baseUrl}${environment.eventsPath}/mine`, {
      params: httpParams,
    });
  }

  getById(id: string): Observable<EventDetail> {
    return this.http.get<EventDetail>(`${this.baseUrl}${environment.eventsPath}/${id}`);
  }

  readiness(id: string): Observable<EventReadiness> {
    return this.http.get<EventReadiness>(
      `${this.baseUrl}${environment.eventsPath}/${id}/readiness`
    );
  }

  /** UC-38 — página pública como o atleta verá, em qualquer status. */
  preview(id: string): Observable<PublicEventDetail> {
    return this.http.get<PublicEventDetail>(
      `${this.baseUrl}${environment.eventsPath}/${id}/preview`
    );
  }

  createPreviewLink(id: string): Observable<PreviewLink> {
    return this.http.post<PreviewLink>(
      `${this.baseUrl}${environment.eventsPath}/${id}/preview-link`,
      {}
    );
  }

  revokePreviewLink(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}${environment.eventsPath}/${id}/preview-link`);
  }

  update(id: string, request: UpdateEventRequest): Observable<EventDetail> {
    return this.http.patch<EventDetail>(`${this.baseUrl}${environment.eventsPath}/${id}`, request);
  }

  publish(id: string): Observable<EventDetail> {
    return this.http.post<EventDetail>(
      `${this.baseUrl}${environment.eventsPath}/${id}/publish`,
      {}
    );
  }

  close(id: string): Observable<EventDetail> {
    return this.http.post<EventDetail>(
      `${this.baseUrl}${environment.eventsPath}/${id}/close`,
      {}
    );
  }

  cancel(id: string): Observable<EventDetail> {
    return this.http.post<EventDetail>(
      `${this.baseUrl}${environment.eventsPath}/${id}/cancel`,
      {}
    );
  }

  startAssistantCreateSession(): Observable<EventAssistantSession> {
    return this.http.post<EventAssistantSession>(
      `${this.baseUrl}${environment.eventsPath}/assistant/sessions`,
      {}
    );
  }

  startAssistantEventSession(eventId: string): Observable<EventAssistantSession> {
    return this.http.post<EventAssistantSession>(
      `${this.baseUrl}${environment.eventsPath}/${eventId}/assistant/sessions`,
      {}
    );
  }

  sendAssistantMessage(sessionId: string, content: string): Observable<EventAssistantTurn> {
    return this.http.post<EventAssistantTurn>(
      `${this.baseUrl}${environment.eventsPath}/assistant/sessions/${sessionId}/messages`,
      { content }
    );
  }

  attachAssistantRegulation(sessionId: string, file: File): Observable<EventAssistantTurn> {
    const body = new FormData();
    body.append('file', file, file.name);
    return this.http.post<EventAssistantTurn>(
      `${this.baseUrl}${environment.eventsPath}/assistant/sessions/${sessionId}/regulation`,
      body
    );
  }

  transcribeAssistantAudio(sessionId: string, file: Blob, fileName: string): Observable<EventAssistantTranscript> {
    const body = new FormData();
    body.append('file', file, fileName);
    return this.http.post<EventAssistantTranscript>(
      `${this.baseUrl}${environment.eventsPath}/assistant/sessions/${sessionId}/audio`,
      body
    );
  }
}
