import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { normalizeApiBaseUrl } from '../auth/api-base.util';
import {
  AdminWithdrawal,
  PagedAdminEventList,
  PlatformFinance,
  UpdateEventPlatformFeeResult,
} from '../models/admin.model';
import { EventDetail, EventStatus } from '../models/event.model';

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly baseUrl = `${normalizeApiBaseUrl(environment.apiUrl)}/api/admin`;

  constructor(private readonly http: HttpClient) {}

  listEvents(params: {
    status?: EventStatus | null;
    skip?: number;
    take?: number;
    sort?: string;
  } = {}): Observable<PagedAdminEventList> {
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
    return this.http.get<PagedAdminEventList>(`${this.baseUrl}/events`, { params: httpParams });
  }

  getFinance(): Observable<PlatformFinance> {
    return this.http.get<PlatformFinance>(`${this.baseUrl}/finance`);
  }

  listWithdrawals(): Observable<AdminWithdrawal[]> {
    return this.http.get<AdminWithdrawal[]>(`${this.baseUrl}/withdrawals`);
  }

  markWithdrawalPaid(id: string): Observable<AdminWithdrawal> {
    return this.http.post<AdminWithdrawal>(`${this.baseUrl}/withdrawals/${id}/pay`, {});
  }

  attachWithdrawalReceipt(id: string, file: File): Observable<AdminWithdrawal> {
    const body = new FormData();
    body.append('receipt', file, file.name);
    return this.http.post<AdminWithdrawal>(`${this.baseUrl}/withdrawals/${id}/receipt`, body);
  }

  downloadWithdrawalReceipt(id: string): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.baseUrl}/withdrawals/${id}/receipt`, {
      observe: 'response',
      responseType: 'blob',
    });
  }

  approveEvent(id: string): Observable<EventDetail> {
    return this.http.post<EventDetail>(`${this.baseUrl}/events/${id}/approve`, {});
  }

  rejectEvent(id: string, reason: string): Observable<EventDetail> {
    return this.http.post<EventDetail>(`${this.baseUrl}/events/${id}/reject`, { reason });
  }

  updatePlatformFee(id: string, platformFeePercent: number): Observable<UpdateEventPlatformFeeResult> {
    return this.http.patch<UpdateEventPlatformFeeResult>(`${this.baseUrl}/events/${id}/platform-fee`, {
      platformFeePercent,
    });
  }
}
