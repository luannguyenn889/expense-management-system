import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import {
  CashflowPoint,
  FinancialCategorySummary,
  FinancialSummary,
  IncomeExpenseComparison,
} from '../models/report.model';
import { ReportService } from './report.service';

describe('ReportService', () => {
  let reportService: ReportService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    reportService = TestBed.inject(ReportService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should fetch financial summary with walletId and date range params', () => {
    const mockSummary: FinancialSummary = {
      userId: 1,
      fromDate: '2026-12-01T00:00:00',
      toDate: '2026-12-31T23:59:59',
      totalIncome: 15000000,
      totalExpense: 4200000,
      netBalance: 10800000,
      totalWalletBalance: 25000000,
      transactionCount: 8,
      categoryBreakdown: [],
    };

    let result: FinancialSummary | undefined;
    reportService
      .getFinancialSummary({
        walletId: 2,
        fromDate: '2026-12-01T00:00:00',
        toDate: '2026-12-31T23:59:59',
      })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(
      (request) =>
        request.url === `${environment.apiUrl}/transactions/summary` &&
        request.params.get('walletId') === '2' &&
        request.params.get('fromDate') === '2026-12-01T00:00:00' &&
        request.params.get('toDate') === '2026-12-31T23:59:59',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ code: 200, message: 'Success', data: mockSummary });

    expect(result).toEqual(mockSummary);
  });

  it('should fetch category stats with period parameters', () => {
    const mockStats: FinancialCategorySummary[] = [
      {
        categoryId: 3,
        categoryName: 'Ăn uống',
        categoryType: 'EXPENSE',
        totalAmount: 2100000,
        percentage: 60,
        transactionCount: 5,
      },
    ];

    let result: FinancialCategorySummary[] | undefined;
    reportService
      .getCategoryStats({ period: 'MONTH', year: 2026, month: 12, walletId: 1 })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(
      (request) =>
        request.url === `${environment.apiUrl}/transactions/category-stats` &&
        request.params.get('period') === 'MONTH' &&
        request.params.get('year') === '2026' &&
        request.params.get('month') === '12' &&
        request.params.get('walletId') === '1',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ code: 200, message: 'Success', data: mockStats });

    expect(result).toEqual(mockStats);
  });

  it('should fetch income expense comparison with quarter parameters', () => {
    const mockComparison: IncomeExpenseComparison = {
      userId: 1,
      walletId: null,
      currentFromDate: '2026-10-01T00:00:00',
      currentToDate: '2026-12-31T23:59:59',
      previousFromDate: '2026-07-01T00:00:00',
      previousToDate: '2026-09-30T23:59:59',
      currentIncome: 30000000,
      currentExpense: 12000000,
      currentNet: 18000000,
      previousIncome: 25000000,
      previousExpense: 10000000,
      previousNet: 15000000,
      incomeDifference: 5000000,
      expenseDifference: 2000000,
      netDifference: 3000000,
      incomeChangePercentage: 20,
      expenseChangePercentage: 20,
      netChangePercentage: 20,
    };

    let result: IncomeExpenseComparison | undefined;
    reportService
      .getIncomeExpenseComparison({ period: 'QUARTER', year: 2026, quarter: 4 })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(
      (request) =>
        request.url === `${environment.apiUrl}/transactions/comparison` &&
        request.params.get('period') === 'QUARTER' &&
        request.params.get('year') === '2026' &&
        request.params.get('quarter') === '4',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ code: 200, message: 'Success', data: mockComparison });

    expect(result).toEqual(mockComparison);
  });

  it('should aggregate monthly cashflow trend across multiple months in chronological order', () => {
    let result: CashflowPoint[] | undefined;
    reportService.getMonthlyCashflowTrend(2, null, new Date(2026, 11, 15)).subscribe((data) => {
      result = data;
    });

    const requests = httpTesting.match((req) =>
      req.url.startsWith(`${environment.apiUrl}/transactions/summary`),
    );
    expect(requests.length).toBe(2);

    requests[0].flush({
      code: 200,
      message: 'Success',
      data: {
        userId: 1,
        fromDate: '2026-11-01T00:00:00',
        toDate: '2026-11-30T23:59:59',
        totalIncome: 10000000,
        totalExpense: 4000000,
        netBalance: 6000000,
        totalWalletBalance: 20000000,
        transactionCount: 3,
        categoryBreakdown: [],
      },
    });
    requests[1].flush({
      code: 200,
      message: 'Success',
      data: {
        userId: 1,
        fromDate: '2026-12-01T00:00:00',
        toDate: '2026-12-31T23:59:59',
        totalIncome: 12000000,
        totalExpense: 5000000,
        netBalance: 7000000,
        totalWalletBalance: 27000000,
        transactionCount: 4,
        categoryBreakdown: [],
      },
    });

    expect(result?.length).toBe(2);
    expect(result?.[0].label).toBe('T11/26');
    expect(result?.[0].income).toBe(10000000);
    expect(result?.[1].label).toBe('T12/26');
    expect(result?.[1].expense).toBe(5000000);
  });
});
