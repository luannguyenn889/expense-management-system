import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CategoryService } from '../../../core/services/category.service';
import { ReportService } from '../../../core/services/report.service';
import { WalletService } from '../../../core/services/wallet.service';
import { ReportOverview } from './report-overview';

describe('ReportOverview', () => {
  it('should load comparison, category stats, and cashflow trend and reload on period change', async () => {
    const reportService = {
      getIncomeExpenseComparison: vi.fn().mockReturnValue(
        of({
          userId: 1,
          walletId: null,
          currentFromDate: '2026-12-01T00:00:00',
          currentToDate: '2026-12-31T23:59:59',
          previousFromDate: '2026-11-01T00:00:00',
          previousToDate: '2026-11-30T23:59:59',
          currentIncome: 10000000,
          currentExpense: 3000000,
          currentNet: 7000000,
          previousIncome: 8000000,
          previousExpense: 2500000,
          previousNet: 5500000,
          incomeDifference: 2000000,
          expenseDifference: 500000,
          netDifference: 1500000,
          incomeChangePercentage: 25,
          expenseChangePercentage: 20,
          netChangePercentage: 27.27,
        }),
      ),
      getCategoryStats: vi.fn().mockReturnValue(
        of([
          {
            categoryId: 1,
            categoryName: 'Ăn uống',
            categoryType: 'EXPENSE',
            totalAmount: 3000000,
            percentage: 100,
            transactionCount: 4,
          },
        ]),
      ),
      getMonthlyCashflowTrend: vi.fn().mockReturnValue(
        of([
          {
            label: 'T12/26',
            fromDate: '2026-12-01T00:00:00',
            toDate: '2026-12-31T23:59:59',
            income: 10000000,
            expense: 3000000,
            net: 7000000,
          },
        ]),
      ),
    };
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of([])),
    };
    const categoryService = {
      getCategories: vi.fn().mockReturnValue(of([])),
    };

    await TestBed.configureTestingModule({
      imports: [ReportOverview],
      providers: [
        { provide: ReportService, useValue: reportService },
        { provide: WalletService, useValue: walletService },
        { provide: CategoryService, useValue: categoryService },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ReportOverview);
    fixture.detectChanges();

    expect(reportService.getIncomeExpenseComparison).toHaveBeenCalledOnce();
    expect(reportService.getCategoryStats).toHaveBeenCalledOnce();
    expect(reportService.getMonthlyCashflowTrend).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('Báo cáo & Thống kê tài chính');
    expect(fixture.nativeElement.textContent).toContain('Ăn uống');

    const periodBtns = fixture.nativeElement.querySelectorAll(
      '.period-btn',
    ) as NodeListOf<HTMLButtonElement>;
    periodBtns[1].click();
    fixture.detectChanges();

    expect(reportService.getIncomeExpenseComparison).toHaveBeenCalledTimes(2);
    expect(reportService.getCategoryStats).toHaveBeenCalledTimes(2);
    expect(reportService.getIncomeExpenseComparison.mock.calls[1][0].period).toBe('QUARTER');
  });
});
