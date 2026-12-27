import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { Wallet, WalletCreateRequest, WalletUpdateRequest } from '../models/wallet.model';
import { unwrapApiResponse } from '../utils/api-response.util';

export class WalletService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getWallets(): Observable<Wallet[]> {
    return this.http
      .get<ApiResponse<Wallet[]>>(`${this.apiUrl}/wallets`)
      .pipe(map(unwrapApiResponse));
  }

  createWallet(request: WalletCreateRequest): Observable<Wallet> {
    return this.http
      .post<ApiResponse<Wallet>>(`${this.apiUrl}/wallets`, request)
      .pipe(map(unwrapApiResponse));
  }

  updateWallet(walletId: number, request: WalletUpdateRequest): Observable<Wallet> {
    return this.http
      .put<ApiResponse<Wallet>>(`${this.apiUrl}/wallets/${walletId}`, request)
      .pipe(map(unwrapApiResponse));
  }

  updateWalletStatus(walletId: number, isActive: boolean): Observable<Wallet> {
    return this.http
      .patch<ApiResponse<Wallet>>(`${this.apiUrl}/wallets/${walletId}`, { isActive })
      .pipe(map(unwrapApiResponse));
  }
}

Injectable({ providedIn: 'root' })(WalletService);
