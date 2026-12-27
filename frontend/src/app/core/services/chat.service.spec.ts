import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { ChatResponse, FinancialSummary } from '../models/chat.model';
import { ChatService } from './chat.service';

describe('ChatService', () => {
  let chatService: ChatService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    chatService = TestBed.inject(ChatService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should post chat request and unwrap ApiResponse data', () => {
    const mockResponse: ChatResponse = {
      reply: 'Tổng chi tháng này là 3.500.000 đ.',
      fromDate: '2026-12-01T00:00:00',
      toDate: '2026-12-31T23:59:59',
      dataEmpty: false,
      provider: 'gemini:gemini-flash-lite-latest',
      generatedAt: '2026-12-11T18:45:00',
    };

    let result: ChatResponse | undefined;
    chatService
      .sendMessage({
        message: 'Tháng này tôi chi bao nhiêu?',
        fromDate: '2026-12-01T00:00:00',
        toDate: '2026-12-31T23:59:59',
      })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(`${environment.apiUrl}/chat`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      message: 'Tháng này tôi chi bao nhiêu?',
      fromDate: '2026-12-01T00:00:00',
      toDate: '2026-12-31T23:59:59',
    });
    req.flush({ code: 200, message: 'Success', data: mockResponse });

    expect(result).toEqual(mockResponse);
  });

  it('should fetch financial summary with optional date range', () => {
    const mockSummary: FinancialSummary = {
      userId: 1,
      fromDate: '2026-12-01T00:00:00',
      toDate: '2026-12-31T23:59:59',
      totalIncome: 20000000,
      totalExpense: 5000000,
      netBalance: 15000000,
      totalWalletBalance: 35000000,
      transactionCount: 6,
      categoryBreakdown: [],
    };

    let result: FinancialSummary | undefined;
    chatService
      .getFinancialSummary('2026-12-01T00:00:00', '2026-12-31T23:59:59')
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(
      (request) =>
        request.url === `${environment.apiUrl}/transactions/summary` &&
        request.params.get('fromDate') === '2026-12-01T00:00:00' &&
        request.params.get('toDate') === '2026-12-31T23:59:59',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ code: 200, message: 'Success', data: mockSummary });

    expect(result).toEqual(mockSummary);
  });

  it('should throw error when backend returns null data', () => {
    let caughtError: Error | undefined;
    chatService.sendMessage({ message: 'Xin chào' }).subscribe({
      error: (err: Error) => {
        caughtError = err;
      },
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/chat`);
    req.flush({ code: 503, message: 'Dịch vụ AI chưa được cấu hình', data: null });

    expect(caughtError?.message).toBe('Dịch vụ AI chưa được cấu hình');
  });

  it('should fetch financial summary without query params when dates are omitted', () => {
    let result: FinancialSummary | undefined;
    chatService.getFinancialSummary().subscribe((data) => {
      result = data;
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/transactions/summary`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().length).toBe(0);
    req.flush({
      code: 200,
      message: 'Success',
      data: {
        userId: 1,
        fromDate: null,
        toDate: null,
        totalIncome: 0,
        totalExpense: 0,
        netBalance: 0,
        totalWalletBalance: 0,
        transactionCount: 0,
        categoryBreakdown: [],
      },
    });

    expect(result?.transactionCount).toBe(0);
  });
});
