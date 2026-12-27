import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import {
  Transaction,
  TransactionCreateRequest,
  TransactionFilter,
  TransactionPageResponse,
  TransactionUpdateRequest,
  WalletDepositRequest,
  WalletTransferRequest,
  WalletTransferResponse,
} from '../models/transaction.model';
import { unwrapApiResponse } from '../utils/api-response.util';

@Injectable({ providedIn: 'root' })
export class TransactionService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getTransactions(filter?: TransactionFilter): Observable<TransactionPageResponse> {
    let params = new HttpParams();
    if (filter) {
      if (filter.walletId != null) params = params.set('walletId', String(filter.walletId));
      if (filter.categoryId != null) params = params.set('categoryId', String(filter.categoryId));
      if (filter.transactionType) params = params.set('transactionType', filter.transactionType);
      if (filter.fromDate) params = params.set('fromDate', filter.fromDate);
      if (filter.toDate) params = params.set('toDate', filter.toDate);
      if (filter.keyword?.trim()) params = params.set('keyword', filter.keyword.trim());
      if (filter.page != null) params = params.set('page', String(filter.page));
      if (filter.size != null) params = params.set('size', String(filter.size));
    }

    return this.http
      .get<ApiResponse<TransactionPageResponse>>(`${this.apiUrl}/transactions`, { params })
      .pipe(map(unwrapApiResponse));
  }

  getTransactionById(transactionId: number): Observable<Transaction> {
    return this.http
      .get<ApiResponse<Transaction>>(`${this.apiUrl}/transactions/${transactionId}`)
      .pipe(map(unwrapApiResponse));
  }

  createTransaction(request: TransactionCreateRequest): Observable<Transaction> {
    return this.http
      .post<ApiResponse<Transaction>>(`${this.apiUrl}/transactions`, request)
      .pipe(map(unwrapApiResponse));
  }

  transferBetweenWallets(request: WalletTransferRequest): Observable<WalletTransferResponse> {
    return this.http
      .post<ApiResponse<WalletTransferResponse>>(`${this.apiUrl}/transactions/transfer`, request)
      .pipe(map(unwrapApiResponse));
  }

  depositToWallet(request: WalletDepositRequest): Observable<Transaction> {
    return this.http
      .post<ApiResponse<Transaction>>(`${this.apiUrl}/transactions/deposit`, request)
      .pipe(map(unwrapApiResponse));
  }

  updateTransaction(
    transactionId: number,
    request: TransactionUpdateRequest,
  ): Observable<Transaction> {
    return this.http
      .put<ApiResponse<Transaction>>(`${this.apiUrl}/transactions/${transactionId}`, request)
      .pipe(map(unwrapApiResponse));
  }
}
