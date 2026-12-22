import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { FinancialSummary } from '../../core/models/report.model';
import { BudgetService } from '../../core/services/budget.service';
import { CategoryService } from '../../core/services/category.service';
import { ReportService } from '../../core/services/report.service';
import { TransactionService } from '../../core/services/transaction.service';
import { WalletService } from '../../core/services/wallet.service';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  const createSummary = (overrides?: Partial<FinancialSummary>): FinancialSummary => ({
    userId: 1,
    fromDate: '2026-12-01T00:00:00',
    toDate: '2026-12-31T23:59:59',
    totalIncome: 15000000,
    totalExpense: 4500000,
    netBalance: 10500000,
    totalWalletBalance: 2500000,
    transactionCount: 5,
    categoryBreakdown: [],
    ...overrides,
  });

  const createWallets = () => [
    {
      walletId: 1,
      walletName: 'Ví hằng ngày',
      balance: 1500000,
      walletType: 'CASH' as const,
      isActive: true,
    },
    { walletId: 2, walletName: 'Ví tiết kiệm', balance: 2500000, isActive: false },
    { walletId: 3, walletName: 'Ví dự phòng', balance: 800000, isActive: true },
    { walletId: 4, walletName: 'Ví du lịch', balance: 200000, isActive: true },
  ];

  it('should summarize wallets, financial KPIs, and recent transactions from APIs', async () => {
    const walletService = { getWallets: vi.fn().mockReturnValue(of(createWallets())) };
    const reportService = {
      getFinancialSummary: vi.fn().mockReturnValue(of(createSummary())),
      getMonthlyCashflowTrend: vi.fn().mockReturnValue(of([])),
      getIncomeExpenseComparison: vi.fn().mockReturnValue(of(null)),
    };
    const transactionService = {
      getTransactions: vi.fn().mockReturnValue(
        of({
          items: [
            {
              transactionId: 10,
              walletId: 1,
              walletName: 'Ví hằng ngày',
              destinationWalletId: null,
              destinationWalletName: null,
              categoryId: 2,
              categoryName: 'Ăn uống',
              transactionType: 'EXPENSE',
              amount: 150000,
              transactionDate: '2026-12-10T12:00:00',
              note: 'Cơm trưa',
            },
          ],
          page: 0,
          size: 5,
          totalElements: 1,
          totalPages: 1,
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: ReportService, useValue: reportService },
        { provide: TransactionService, useValue: transactionService },
        { provide: CategoryService, useValue: { getCategories: vi.fn().mockReturnValue(of([])) } },
        { provide: BudgetService, useValue: { getBudgetUsages: vi.fn().mockReturnValue(of([])) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(walletService.getWallets).toHaveBeenCalledOnce();
    expect(reportService.getFinancialSummary).toHaveBeenCalledOnce();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('15.000.000');
    expect(text).toContain('4.500.000');
    expect(text).toContain('10.500.000');
    expect(text).toContain('2.500.000');
    expect(text).toContain('3/4 ví đang hoạt động');
    expect(text).toContain('Ví hằng ngày');
    expect(text).toContain('Ăn uống');
    expect(text).toContain('Cơm trưa');
  });

  it('should reload overview when filtering by wallet or period', async () => {
    const walletService = { getWallets: vi.fn().mockReturnValue(of(createWallets())) };
    const reportService = {
      getFinancialSummary: vi.fn().mockReturnValue(of(createSummary())),
      getMonthlyCashflowTrend: vi.fn().mockReturnValue(of([])),
      getIncomeExpenseComparison: vi.fn().mockReturnValue(of(null)),
    };
    const transactionService = {
      getTransactions: vi.fn().mockReturnValue(
        of({ items: [], page: 0, size: 5, totalElements: 0, totalPages: 0 }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: ReportService, useValue: reportService },
        { provide: TransactionService, useValue: transactionService },
        { provide: CategoryService, useValue: { getCategories: vi.fn().mockReturnValue(of([])) } },
        { provide: BudgetService, useValue: { getBudgetUsages: vi.fn().mockReturnValue(of([])) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();

    const select = fixture.nativeElement.querySelector('.wallet-filter select') as HTMLSelectElement;
    select.value = '1';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(reportService.getFinancialSummary).toHaveBeenCalledTimes(2);
    expect(reportService.getFinancialSummary.mock.calls[1][0].walletId).toBe(1);

    const periodTabs = fixture.nativeElement.querySelectorAll('.period-tab') as NodeListOf<HTMLButtonElement>;
    periodTabs[1].click();
    fixture.detectChanges();

    expect(reportService.getFinancialSummary).toHaveBeenCalledTimes(3);
  });

  it('should render loading skeleton, empty period state, and error retry state', async () => {
    const summarySubject = new Subject<FinancialSummary>();
    const walletService = { getWallets: vi.fn().mockReturnValue(of(createWallets())) };
    const reportService = {
      getFinancialSummary: vi
        .fn()
        .mockReturnValueOnce(summarySubject.asObservable())
        .mockReturnValueOnce(throwError(() => new Error('Lỗi kết nối báo cáo')))
        .mockReturnValueOnce(of(createSummary({ totalIncome: 0, totalExpense: 0, netBalance: 0, transactionCount: 0 }))),
      getMonthlyCashflowTrend: vi.fn().mockReturnValue(of([])),
      getIncomeExpenseComparison: vi.fn().mockReturnValue(of(null)),
    };
    const transactionService = {
      getTransactions: vi.fn().mockReturnValue(
        of({ items: [], page: 0, size: 5, totalElements: 0, totalPages: 0 }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: ReportService, useValue: reportService },
        { provide: TransactionService, useValue: transactionService },
        { provide: CategoryService, useValue: { getCategories: vi.fn().mockReturnValue(of([])) } },
        { provide: BudgetService, useValue: { getBudgetUsages: vi.fn().mockReturnValue(of([])) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.summary-skeleton').length).toBe(4);

    summarySubject.error(new Error('Mất kết nối'));
    fixture.detectChanges();

    const periodTabs = fixture.nativeElement.querySelectorAll('.period-tab') as NodeListOf<HTMLButtonElement>;
    periodTabs[1].click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.dashboard-error')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Lỗi kết nối báo cáo');

    const retryBtn = fixture.nativeElement.querySelector('.dashboard-error button') as HTMLButtonElement;
    retryBtn.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.dashboard-error')).toBeNull();
    expect(fixture.nativeElement.querySelector('.period-empty-callout')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Chưa có giao dịch thu/chi');
  });

  it('should update active period label when applying a valid custom date range', async () => {
    // 1. Arrange (Given)
    const walletService = { getWallets: vi.fn().mockReturnValue(of(createWallets())) };
    const reportService = {
      getFinancialSummary: vi.fn().mockReturnValue(of(createSummary())),
      getMonthlyCashflowTrend: vi.fn().mockReturnValue(of([])),
      getIncomeExpenseComparison: vi.fn().mockReturnValue(of(null)),
    };
    const transactionService = {
      getTransactions: vi.fn().mockReturnValue(
        of({ items: [], page: 0, size: 5, totalElements: 0, totalPages: 0 }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: ReportService, useValue: reportService },
        { provide: TransactionService, useValue: transactionService },
        { provide: CategoryService, useValue: { getCategories: vi.fn().mockReturnValue(of([])) } },
        { provide: BudgetService, useValue: { getBudgetUsages: vi.fn().mockReturnValue(of([])) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();

    // 2. Act (When)
    const periodTabs = fixture.nativeElement.querySelectorAll(
      '.period-tab',
    ) as NodeListOf<HTMLButtonElement>;
    periodTabs[4].click();
    fixture.detectChanges();

    const fromInput = fixture.nativeElement.querySelector(
      'input[formControlName="fromDate"]',
    ) as HTMLInputElement;
    const toInput = fixture.nativeElement.querySelector(
      'input[formControlName="toDate"]',
    ) as HTMLInputElement;
    fromInput.value = '2026-01-01';
    fromInput.dispatchEvent(new Event('input'));
    toInput.value = '2026-01-15';
    toInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    // 3. Assert (Then) - before clicking Apply, label should not reflect unapplied draft dates
    expect(
      fixture.nativeElement.querySelector('.income-card .summary-footnote')?.textContent,
    ).not.toContain('01/01/2026 – 15/01/2026');

    // 2. Act (When) - apply valid custom range
    const applyBtn = fixture.nativeElement.querySelector('.range-apply-btn') as HTMLButtonElement;
    applyBtn.click();
    fixture.detectChanges();

    // 3. Assert (Then)
    expect(reportService.getFinancialSummary).toHaveBeenCalledTimes(2);
    expect(reportService.getFinancialSummary.mock.calls[1][0]).toEqual({
      walletId: null,
      fromDate: '2026-01-01T00:00:00',
      toDate: '2026-01-15T23:59:59',
    });
    expect(
      fixture.nativeElement.querySelector('.income-card .summary-footnote')?.textContent,
    ).toContain('01/01/2026 – 15/01/2026');
    expect(fixture.nativeElement.querySelector('.transactions-preview')?.textContent).toContain(
      '01/01/2026 – 15/01/2026',
    );
  });

  it('should keep previous applied period label when custom date range is invalid', async () => {
    // 1. Arrange (Given)
    const walletService = { getWallets: vi.fn().mockReturnValue(of(createWallets())) };
    const reportService = {
      getFinancialSummary: vi.fn().mockReturnValue(of(createSummary())),
      getMonthlyCashflowTrend: vi.fn().mockReturnValue(of([])),
      getIncomeExpenseComparison: vi.fn().mockReturnValue(of(null)),
    };
    const transactionService = {
      getTransactions: vi.fn().mockReturnValue(
        of({ items: [], page: 0, size: 5, totalElements: 0, totalPages: 0 }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: ReportService, useValue: reportService },
        { provide: TransactionService, useValue: transactionService },
        { provide: CategoryService, useValue: { getCategories: vi.fn().mockReturnValue(of([])) } },
        { provide: BudgetService, useValue: { getBudgetUsages: vi.fn().mockReturnValue(of([])) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();

    const periodTabs = fixture.nativeElement.querySelectorAll(
      '.period-tab',
    ) as NodeListOf<HTMLButtonElement>;
    periodTabs[4].click();
    fixture.detectChanges();

    const fromInput = fixture.nativeElement.querySelector(
      'input[formControlName="fromDate"]',
    ) as HTMLInputElement;
    const toInput = fixture.nativeElement.querySelector(
      'input[formControlName="toDate"]',
    ) as HTMLInputElement;
    fromInput.value = '2026-01-01';
    fromInput.dispatchEvent(new Event('input'));
    toInput.value = '2026-01-15';
    toInput.dispatchEvent(new Event('input'));
    (fixture.nativeElement.querySelector('.range-apply-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('.income-card .summary-footnote')?.textContent,
    ).toContain('01/01/2026 – 15/01/2026');
    expect(reportService.getFinancialSummary).toHaveBeenCalledTimes(2);

    // 2. Act (When) - submit invalid range where fromDate > toDate
    fromInput.value = '2026-02-20';
    fromInput.dispatchEvent(new Event('input'));
    toInput.value = '2026-02-05';
    toInput.dispatchEvent(new Event('input'));
    (fixture.nativeElement.querySelector('.range-apply-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    // 3. Assert (Then)
    expect(fixture.nativeElement.querySelector('.range-error-text')?.textContent).toContain(
      'Ngày bắt đầu không được sau ngày kết thúc.',
    );
    expect(reportService.getFinancialSummary).toHaveBeenCalledTimes(2);
    expect(
      fixture.nativeElement.querySelector('.income-card .summary-footnote')?.textContent,
    ).toContain('01/01/2026 – 15/01/2026');
  });
});
