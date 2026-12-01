import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { WalletTransferRequest, WalletTransferResponse } from '../models/transaction.model';
import { unwrapApiResponse } from '../utils/api-response.util';

@Injectable({ providedIn: 'root' })
export class TransactionService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  transferBetweenWallets(request: WalletTransferRequest): Observable<WalletTransferResponse> {
    return this.http
      .post<ApiResponse<WalletTransferResponse>>(`${this.apiUrl}/transactions/transfer`, request)
      .pipe(map(unwrapApiResponse));
  }
}
