import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import {
  Transaction,
  TransactionPageResponse,
  WalletTransferResponse,
} from '../models/transaction.model';
import { TransactionService } from './transaction.service';

describe('TransactionService', () => {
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
    req.flush({ code: 201, message: 'Success', data: mockResponse });

    expect(result).toEqual(mockResponse);
  });

  it('should fetch filtered transaction history with query params', () => {
    const mockPage: TransactionPageResponse = {
      items: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
    };

    let result: TransactionPageResponse | undefined;
    transactionService
      .getTransactions({
        walletId: 1,
        transactionType: 'EXPENSE',
        keyword: 'cà phê',
        page: 0,
        size: 20,
      })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(
      (request) =>
        request.url === `${environment.apiUrl}/transactions` &&
        request.params.get('walletId') === '1' &&
        request.params.get('transactionType') === 'EXPENSE' &&
        request.params.get('keyword') === 'cà phê',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ code: 200, message: 'Success', data: mockPage });

    expect(result).toEqual(mockPage);
  });

  it('should post deposit request and return created transaction', () => {
    const mockTx: Transaction = {
      transactionId: 15,
      walletId: 1,
      walletName: 'Ví Chính',
      destinationWalletId: null,
      destinationWalletName: null,
      categoryId: 5,
      categoryName: 'Nạp tiền',
      transactionType: 'INCOME',
      amount: 500000,
      transactionDate: '2026-12-01T12:00:00',
      note: 'Nạp thêm',
    };

    let result: Transaction | undefined;
    transactionService
      .depositToWallet({ walletId: 1, amount: 500000, note: 'Nạp thêm' })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(`${environment.apiUrl}/transactions/deposit`);
    expect(req.request.method).toBe('POST');
    req.flush({ code: 201, message: 'Created', data: mockTx });

    expect(result).toEqual(mockTx);
  });

  it('should put update transaction request and return updated transaction', () => {
    const mockTx: Transaction = {
      transactionId: 15,
      walletId: 1,
      walletName: 'Ví Chính',
      destinationWalletId: null,
      destinationWalletName: null,
      categoryId: 3,
      categoryName: 'Ăn uống',
      transactionType: 'EXPENSE',
      amount: 120000,
      transactionDate: '2026-12-01T12:00:00',
      note: 'Đã cập nhật',
    };

    let result: Transaction | undefined;
    transactionService
      .updateTransaction(15, { amount: 120000, categoryId: 3, note: 'Đã cập nhật' })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(`${environment.apiUrl}/transactions/15`);
    expect(req.request.method).toBe('PUT');
    req.flush({ code: 200, message: 'Success', data: mockTx });

    expect(result).toEqual(mockTx);
  });

  it('should fetch single transaction by id', () => {
    const mockTx: Transaction = {
      transactionId: 15,
      walletId: 1,
      walletName: 'Ví Chính',
      destinationWalletId: null,
      destinationWalletName: null,
      categoryId: 3,
      categoryName: 'Ăn uống',
      transactionType: 'EXPENSE',
      amount: 120000,
      transactionDate: '2026-12-01T12:00:00',
      note: 'Chi tiết',
    };

    let result: Transaction | undefined;
    transactionService.getTransactionById(15).subscribe((data) => {
      result = data;
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/transactions/15`);
    expect(req.request.method).toBe('GET');
    req.flush({ code: 200, message: 'Success', data: mockTx });

    expect(result).toEqual(mockTx);
  });

  it('should fetch transactions without query params when filter is omitted', () => {
    let result: TransactionPageResponse | undefined;
    transactionService.getTransactions().subscribe((data) => {
      result = data;
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/transactions`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().length).toBe(0);
    req.flush({
      code: 200,
      message: 'Success',
      data: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 },
    });

    expect(result?.items).toEqual([]);
  });

  it('should throw error when deposit returns null data', () => {
    let caughtError: Error | undefined;
    transactionService.depositToWallet({ walletId: 1, amount: 100000 }).subscribe({
      error: (err: Error) => {
        caughtError = err;
      },
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/transactions/deposit`);
    req.flush({ code: 400, message: 'Ví đã ngừng hoạt động', data: null });

    expect(caughtError?.message).toBe('Ví đã ngừng hoạt động');
  });

  it('should post createTransaction request and unwrap response', () => {
    const mockTx: Transaction = {
      transactionId: 201,
      walletId: 1,
      walletName: 'Ví Tiền Mặt',
      destinationWalletId: null,
      destinationWalletName: null,
      categoryId: 3,
      categoryName: 'Ăn sáng',
      transactionType: 'EXPENSE',
      amount: 45000,
      transactionDate: '2026-12-18T07:30:00',
      note: 'Phở bò',
    };

    let result: Transaction | undefined;
    transactionService
      .createTransaction({
        walletId: 1,
        categoryId: 3,
        transactionType: 'EXPENSE',
        amount: 45000,
        note: 'Phở bò',
      })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(`${environment.apiUrl}/transactions`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      walletId: 1,
      categoryId: 3,
      transactionType: 'EXPENSE',
      amount: 45000,
      note: 'Phở bò',
    });
    req.flush({ code: 201, message: 'Created', data: mockTx });

    expect(result).toEqual(mockTx);
  });

  it('should throw error when createTransaction returns null data', () => {
    let caughtError: Error | undefined;
    transactionService
      .createTransaction({
        walletId: 1,
        categoryId: 3,
        transactionType: 'EXPENSE',
        amount: 9999999,
      })
      .subscribe({
        error: (err: Error) => {
          caughtError = err;
        },
      });

    const req = httpTesting.expectOne(`${environment.apiUrl}/transactions`);
    req.flush({ code: 400, message: 'Số dư ví không đủ', data: null });

    expect(caughtError?.message).toBe('Số dư ví không đủ');
  });
});
