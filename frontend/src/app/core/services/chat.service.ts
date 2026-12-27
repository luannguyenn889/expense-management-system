import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { ChatRequest, ChatResponse, FinancialSummary } from '../models/chat.model';
import { unwrapApiResponse } from '../utils/api-response.util';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  sendMessage(request: ChatRequest): Observable<ChatResponse> {
    return this.http
      .post<ApiResponse<ChatResponse>>(`${this.apiUrl}/chat`, request)
      .pipe(map(unwrapApiResponse));
  }

  getFinancialSummary(fromDate?: string, toDate?: string): Observable<FinancialSummary> {
    let params = new HttpParams();
    if (fromDate) {
      params = params.set('fromDate', fromDate);
    }
    if (toDate) {
      params = params.set('toDate', toDate);
    }

    return this.http
      .get<ApiResponse<FinancialSummary>>(`${this.apiUrl}/transactions/summary`, { params })
      .pipe(map(unwrapApiResponse));
  }
}
