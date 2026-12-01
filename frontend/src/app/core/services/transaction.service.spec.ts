import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { WalletTransferResponse } from '../models/transaction.model';
import { TransactionService } from './transaction.service';

describe('TransactionService (CNTT46-62)', () => {
  let transactionService: TransactionService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    transactionService = TestBed.inject(TransactionService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should post wallet transfer request and unwrap response', () => {
    const mockResponse: WalletTransferResponse = {
      transaction: {
        transactionId: 10,
        walletId: 1,
        walletName: 'Ví Tiền Mặt',
        destinationWalletId: 2,
        destinationWalletName: 'Ví Ngân Hàng',
        categoryId: null,
        categoryName: null,
        transactionType: 'TRANSFER',
        amount: 200000,
        transactionDate: '2026-12-01T10:00:00',
        note: 'Chuyển sang tiết kiệm',
      },
      sourceWalletId: 1,
      sourceWalletName: 'Ví Tiền Mặt',
      sourceWalletBalance: 800000,
      destinationWalletId: 2,
      destinationWalletName: 'Ví Ngân Hàng',
      destinationWalletBalance: 700000,
    };

    let result: WalletTransferResponse | undefined;
    transactionService
      .transferBetweenWallets({
        sourceWalletId: 1,
        destinationWalletId: 2,
        amount: 200000,
        note: 'Chuyển sang tiết kiệm',
      })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(`${environment.apiUrl}/transactions/transfer`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      sourceWalletId: 1,
      destinationWalletId: 2,
      amount: 200000,
      note: 'Chuyển sang tiết kiệm',
    });
    req.flush({ code: 201, message: 'Chuyển tiền giữa các ví thành công', data: mockResponse });

    expect(result).toEqual(mockResponse);
  });
});
