import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, forkJoin, Subject, takeUntil } from 'rxjs';
import {
  CashflowPoint,
  FinancialCategorySummary,
  IncomeExpenseComparison,
  ReportPeriodType,
} from '../../../core/models/report.model';
import { Category } from '../../../core/models/category.model';
import { Wallet } from '../../../core/models/wallet.model';
import { CategoryService } from '../../../core/services/category.service';
import { ReportService } from '../../../core/services/report.service';
import { WalletService } from '../../../core/services/wallet.service';
import { getErrorMessage } from '../../../core/utils/error-message.util';
import { CashflowChart } from '../cashflow-chart/cashflow-chart';
import { CategoryExpenseChart } from '../category-expense-chart/category-expense-chart';

@Component({
  selector: 'app-report-overview',
  imports: [CashflowChart, CategoryExpenseChart],
  templateUrl: './report-overview.html',
  styleUrl: './report-overview.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportOverview implements OnInit {
  private readonly reportService = inject(ReportService);
  private readonly walletService = inject(WalletService);
  private readonly categoryService = inject(CategoryService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly cancelLoad$ = new Subject<void>();
  private readonly now = new Date();

  protected readonly periodOptions: ReadonlyArray<{ value: ReportPeriodType; label: string }> = [
    { value: 'MONTH', label: 'Theo tháng' },
    { value: 'QUARTER', label: 'Theo quý' },
    { value: 'YEAR', label: 'Theo năm' },
  ];

  protected readonly yearOptions = [
    this.now.getFullYear(),
    this.now.getFullYear() - 1,
    this.now.getFullYear() - 2,
  ];

  protected readonly monthOptions = Array.from({ length: 12 }, (_, idx) => idx + 1);
  protected readonly quarterOptions = [1, 2, 3, 4];

  protected readonly wallets = signal<Wallet[]>([]);
  protected readonly selectedPeriod = signal<ReportPeriodType>('MONTH');
  protected readonly selectedYear = signal(this.now.getFullYear());
  protected readonly selectedMonth = signal(this.now.getMonth() + 1);
  protected readonly selectedQuarter = signal(Math.floor(this.now.getMonth() / 3) + 1);
  protected readonly selectedWalletId = signal<number | null>(null);

  protected readonly cashflowPoints = signal<CashflowPoint[]>([]);
  protected readonly comparison = signal<IncomeExpenseComparison | null>(null);
  protected readonly categoryStats = signal<FinancialCategorySummary[]>([]);
  protected readonly expenseCategories = signal<Category[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal('');

  protected readonly periodLabel = computed(() => {
    const period = this.selectedPeriod();
    const year = this.selectedYear();
    if (period === 'QUARTER') {
      return `Quý ${this.selectedQuarter()}/${year}`;
    }
    if (period === 'YEAR') {
      return `Năm ${year}`;
    }
    return `Tháng ${this.selectedMonth()}/${year}`;
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.cancelLoad$.next();
      this.cancelLoad$.complete();
    });
  }

  ngOnInit(): void {
    this.walletService
      .getWallets()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (wallets) => this.wallets.set(wallets),
        error: () => undefined,
      });

    this.categoryService
      .getCategories('EXPENSE')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categories) => this.expenseCategories.set(categories),
        error: () => undefined,
      });

    this.loadReports();
  }

  protected loadReports(): void {
    this.cancelLoad$.next();
    this.errorMessage.set('');
    this.isLoading.set(true);

    const period = this.selectedPeriod();
    const year = this.selectedYear();
    const month = this.selectedMonth();
    const quarter = this.selectedQuarter();
    const walletId = this.selectedWalletId();

    const anchorDate =
      period === 'MONTH'
        ? new Date(year, month - 1, 15)
        : period === 'QUARTER'
          ? new Date(year, quarter * 3 - 1, 15)
          : new Date(year, 11, 15);

    const monthsCount = period === 'YEAR' ? 12 : 6;

    forkJoin({
      comparison: this.reportService.getIncomeExpenseComparison({
        walletId,
        period,
        year,
        month: period === 'MONTH' ? month : undefined,
        quarter: period === 'QUARTER' ? quarter : undefined,
      }),
      categoryStats: this.reportService.getCategoryStats({
        walletId,
        period,
        year,
        month: period === 'MONTH' ? month : undefined,
        quarter: period === 'QUARTER' ? quarter : undefined,
      }),
      trend: this.reportService.getMonthlyCashflowTrend(monthsCount, walletId, anchorDate),
    })
      .pipe(
        takeUntil(this.cancelLoad$),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: ({ comparison, categoryStats, trend }) => {
          this.comparison.set(comparison);
          this.categoryStats.set(categoryStats);
          this.cashflowPoints.set(trend);
        },
        error: (error: unknown) =>
          this.errorMessage.set(
            getErrorMessage(error, 'Không thể tải dữ liệu báo cáo thống kê. Vui lòng thử lại.'),
          ),
      });
  }

  protected onSelectPeriod(period: ReportPeriodType): void {
    this.selectedPeriod.set(period);
    this.loadReports();
  }

  protected onYearChange(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    if (!Number.isNaN(value)) {
      this.selectedYear.set(value);
      this.loadReports();
    }
  }

  protected onMonthChange(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    if (!Number.isNaN(value)) {
      this.selectedMonth.set(value);
      this.loadReports();
    }
  }

  protected onQuarterChange(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    if (!Number.isNaN(value)) {
      this.selectedQuarter.set(value);
      this.loadReports();
    }
  }

  protected onWalletChange(event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;
    this.selectedWalletId.set(raw ? Number(raw) : null);
    this.loadReports();
  }
}
