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
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, finalize, forkJoin, of, Subject, takeUntil } from 'rxjs';
import { BudgetUsage } from '../../core/models/budget.model';
import {
  CashflowPoint,
  DashboardPeriodPreset,
  FinancialCategorySummary,
  FinancialSummary,
  IncomeExpenseComparison,
} from '../../core/models/report.model';
import { Category } from '../../core/models/category.model';
import { Transaction } from '../../core/models/transaction.model';
import { Wallet } from '../../core/models/wallet.model';
import { BudgetService } from '../../core/services/budget.service';
import { CategoryService } from '../../core/services/category.service';
import { ReportService } from '../../core/services/report.service';
import { TransactionService } from '../../core/services/transaction.service';
import { WalletService } from '../../core/services/wallet.service';
import { getErrorMessage } from '../../core/utils/error-message.util';
import { getWalletTypeIcon, getWalletTypeLabel } from '../../core/utils/wallet-type.util';
import { CurrencyVndPipe } from '../../shared/pipes/currency-vnd.pipe';
import { BudgetAlertBanner } from '../budget/budget-alert-banner/budget-alert-banner';
import { BudgetProgressCard } from '../budget/budget-progress-card/budget-progress-card';
import { CashflowChart } from '../report/cashflow-chart/cashflow-chart';
import { CategoryExpenseChart } from '../report/category-expense-chart/category-expense-chart';

@Component({
  selector: 'app-dashboard',
  imports: [
    CurrencyVndPipe,
    RouterLink,
    ReactiveFormsModule,
    CashflowChart,
    CategoryExpenseChart,
    BudgetAlertBanner,
    BudgetProgressCard,
  ],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css', './dashboard-widgets.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly walletService = inject(WalletService);
  private readonly reportService = inject(ReportService);
  private readonly transactionService = inject(TransactionService);
  private readonly categoryService = inject(CategoryService);
  private readonly budgetService = inject(BudgetService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly cancelOverview$ = new Subject<void>();

  protected readonly periodOptions: ReadonlyArray<{ value: DashboardPeriodPreset; label: string }> = [
    { value: 'THIS_MONTH', label: 'Tháng này' },
    { value: 'LAST_MONTH', label: 'Tháng trước' },
    { value: 'THIS_QUARTER', label: 'Quý này' },
    { value: 'THIS_YEAR', label: 'Năm nay' },
    { value: 'CUSTOM', label: 'Tùy chọn' },
  ];

  protected readonly wallets = signal<Wallet[]>([]);
  protected readonly summary = signal<FinancialSummary | null>(null);
  protected readonly recentTransactions = signal<Transaction[]>([]);
  protected readonly cashflowPoints = signal<CashflowPoint[]>([]);
  protected readonly cashflowComparison = signal<IncomeExpenseComparison | null>(null);
  protected readonly isCashflowLoading = signal(true);
  protected readonly cashflowErrorMessage = signal('');
  protected readonly expenseCategories = signal<Category[]>([]);
  protected readonly budgetUsages = signal<BudgetUsage[]>([]);

  protected readonly selectedPeriod = signal<DashboardPeriodPreset>('THIS_MONTH');
  protected readonly selectedWalletId = signal<number | null>(null);
  protected readonly customRangeError = signal('');

  protected readonly isWalletsLoading = signal(true);
  protected readonly isOverviewLoading = signal(true);
  protected readonly walletsErrorMessage = signal('');
  protected readonly overviewErrorMessage = signal('');

  protected readonly customRangeForm = this.fb.nonNullable.group({
    fromDate: [this.getDefaultFromDate(), [Validators.required]],
    toDate: [this.getDefaultToDate(), [Validators.required]],
  });

  protected readonly appliedCustomRange = signal<{ fromDate: string; toDate: string }>(
    this.customRangeForm.getRawValue(),
  );

  protected readonly isCustomPeriod = computed(() => this.selectedPeriod() === 'CUSTOM');
  protected readonly isLoading = computed(
    () => this.isWalletsLoading() || this.isOverviewLoading(),
  );
  protected readonly errorMessage = computed(
    () => this.overviewErrorMessage() || this.walletsErrorMessage(),
  );

  protected readonly selectedWallet = computed(() => {
    const id = this.selectedWalletId();
    if (id == null) {
      return null;
    }
    return this.wallets().find((wallet) => wallet.walletId === id) ?? null;
  });

  protected readonly totalWalletBalance = computed(() => {
    const wallet = this.selectedWallet();
    if (wallet) {
      return wallet.balance;
    }
    const summaryData = this.summary();
    if (summaryData && summaryData.totalWalletBalance != null) {
      return summaryData.totalWalletBalance;
    }
    return this.wallets()
      .filter((item) => item.isActive !== false)
      .reduce((total, item) => total + item.balance, 0);
  });

  protected readonly activeWalletCount = computed(
    () => this.wallets().filter((wallet) => wallet.isActive !== false).length,
  );

  protected readonly totalIncome = computed(() => this.summary()?.totalIncome ?? 0);
  protected readonly totalExpense = computed(() => this.summary()?.totalExpense ?? 0);
  protected readonly netBalance = computed(() => this.summary()?.netBalance ?? 0);
  protected readonly transactionCount = computed(() => this.summary()?.transactionCount ?? 0);

  protected readonly expenseCategoryStats = computed<FinancialCategorySummary[]>(() =>
    (this.summary()?.categoryBreakdown ?? []).filter(
      (item) => item.categoryType.toUpperCase() === 'EXPENSE',
    ),
  );

  protected readonly topBudgetPreviews = computed<BudgetUsage[]>(() => {
    const names = new Map<number, string>();
    for (const cat of this.expenseCategories()) {
      names.set(cat.categoryId, cat.categoryName);
    }
    const rank = (status: BudgetUsage['warningStatus']) =>
      status === 'EXCEEDED' ? 0 : status === 'NEAR_LIMIT' ? 1 : 2;

    return this.budgetUsages()
      .filter((item) => item.isActive)
      .map((item) => ({
        ...item,
        categoryName: item.categoryName || names.get(item.categoryId) || `Danh mục #${item.categoryId}`,
      }))
      .sort(
        (a, b) =>
          rank(a.warningStatus) - rank(b.warningStatus) || b.usagePercentage - a.usagePercentage,
      )
      .slice(0, 3);
  });

  protected readonly budgetAlerts = computed<BudgetUsage[]>(() =>
    this.topBudgetPreviews().filter((item) => item.warningStatus !== 'NORMAL'),
  );

  protected readonly expenseRatio = computed<number | null>(() => {
    const income = this.totalIncome();
    if (income <= 0) {
      return null;
    }
    return Math.round((this.totalExpense() / income) * 100);
  });

  protected readonly activePeriodLabel = computed(() => {
    const preset = this.selectedPeriod();
    if (preset === 'CUSTOM') {
      const { fromDate, toDate } = this.appliedCustomRange();
      if (fromDate && toDate) {
        return `${this.formatDisplayDate(fromDate)} – ${this.formatDisplayDate(toDate)}`;
      }
      return 'Kỳ tùy chọn';
    }
    return this.periodOptions.find((item) => item.value === preset)?.label ?? 'Tháng này';
  });

  protected readonly walletTypeIcon = getWalletTypeIcon;
  protected readonly walletTypeLabel = getWalletTypeLabel;
  protected readonly today = new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.cancelOverview$.next();
      this.cancelOverview$.complete();
    });
  }

  ngOnInit(): void {
    this.loadWallets();
    this.loadExpenseCategories();
    this.loadBudgetPreviews();
    this.loadOverviewData();
    this.loadCashflowPreview();
  }

  protected loadBudgetPreviews(): void {
    this.budgetService
      .getBudgetUsages()
      .pipe(
        catchError(() => of([] as BudgetUsage[])),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((usages) => this.budgetUsages.set(usages ?? []));
  }

  protected loadExpenseCategories(): void {
    this.categoryService
      .getCategories('EXPENSE')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categories) => this.expenseCategories.set(categories),
        error: () => undefined,
      });
  }

  protected loadWallets(): void {
    this.walletsErrorMessage.set('');
    this.isWalletsLoading.set(true);
    this.walletService
      .getWallets()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isWalletsLoading.set(false)),
      )
      .subscribe({
        next: (wallets) => this.wallets.set(wallets),
        error: (error: unknown) =>
          this.walletsErrorMessage.set(
            getErrorMessage(error, 'Không thể tải danh sách ví. Vui lòng thử lại.'),
          ),
      });
  }

  protected loadOverviewData(): void {
    const range = this.resolveDateRange();
    if (!range) {
      return;
    }

    this.cancelOverview$.next();
    this.overviewErrorMessage.set('');
    this.isOverviewLoading.set(true);

    const walletId = this.selectedWalletId();

    forkJoin({
      summary: this.reportService.getFinancialSummary({
        walletId,
        fromDate: range.fromDate,
        toDate: range.toDate,
      }),
      recent: this.transactionService
        .getTransactions({
          walletId,
          fromDate: range.fromDate,
          toDate: range.toDate,
          page: 0,
          size: 5,
        })
        .pipe(catchError(() => of({ items: [], page: 0, size: 5, totalElements: 0, totalPages: 0 }))),
    })
      .pipe(
        takeUntil(this.cancelOverview$),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isOverviewLoading.set(false)),
      )
      .subscribe({
        next: ({ summary, recent }) => {
          this.summary.set(summary);
          this.recentTransactions.set(recent.items ?? []);
        },
        error: (error: unknown) =>
          this.overviewErrorMessage.set(
            getErrorMessage(error, 'Không thể tải dữ liệu tổng quan tài chính. Vui lòng thử lại.'),
          ),
      });
  }

  protected loadCashflowPreview(): void {
    this.cashflowErrorMessage.set('');
    this.isCashflowLoading.set(true);
    const walletId = this.selectedWalletId();

    forkJoin({
      points: this.reportService.getMonthlyCashflowTrend(6, walletId),
      comparison: this.reportService
        .getIncomeExpenseComparison({ walletId, period: 'MONTH' })
        .pipe(catchError(() => of(null))),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isCashflowLoading.set(false)),
      )
      .subscribe({
        next: ({ points, comparison }) => {
          this.cashflowPoints.set(points);
          this.cashflowComparison.set(comparison);
        },
        error: () =>
          this.cashflowErrorMessage.set('Không thể tải biểu đồ thu chi 6 tháng gần nhất.'),
      });
  }

  protected onRetryAll(): void {
    if (this.walletsErrorMessage()) {
      this.loadWallets();
    }
    this.loadOverviewData();
    this.loadCashflowPreview();
  }

  protected onSelectPeriod(preset: DashboardPeriodPreset): void {
    this.customRangeError.set('');
    this.selectedPeriod.set(preset);
    if (preset !== 'CUSTOM') {
      this.loadOverviewData();
    }
  }

  protected onWalletFilterChange(event: Event): void {
    const select = event.target as HTMLSelectElement | null;
    const raw = select?.value ?? '';
    this.selectedWalletId.set(raw ? Number(raw) : null);
    this.loadOverviewData();
    this.loadCashflowPreview();
  }

  protected onApplyCustomRange(): void {
    const { fromDate, toDate } = this.customRangeForm.getRawValue();
    if (!fromDate || !toDate) {
      this.customRangeError.set('Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.');
      return;
    }
    if (fromDate > toDate) {
      this.customRangeError.set('Ngày bắt đầu không được sau ngày kết thúc.');
      return;
    }
    this.customRangeError.set('');
    this.appliedCustomRange.set({ fromDate, toDate });
    this.loadOverviewData();
  }

  protected getTransactionTypeLabel(type: Transaction['transactionType']): string {
    if (type === 'INCOME') {
      return 'Thu nhập';
    }
    if (type === 'EXPENSE') {
      return 'Chi tiêu';
    }
    return 'Chuyển ví';
  }

  protected formatTransactionDate(dateString: string): string {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) {
      return dateString;
    }
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  private resolveDateRange(): { fromDate: string; toDate: string } | null {
    const preset = this.selectedPeriod();
    if (preset === 'CUSTOM') {
      const { fromDate, toDate } = this.appliedCustomRange();
      if (!fromDate || !toDate || fromDate > toDate) {
        this.customRangeError.set('Khoảng thời gian tùy chọn chưa hợp lệ.');
        return null;
      }
      return {
        fromDate: `${fromDate}T00:00:00`,
        toDate: `${toDate}T23:59:59`,
      };
    }

    const now = new Date();
    let start: Date;
    let end: Date;

    if (preset === 'LAST_MONTH') {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
    } else if (preset === 'THIS_QUARTER') {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      start = new Date(now.getFullYear(), quarterStartMonth, 1, 0, 0, 0);
      end = new Date(now.getFullYear(), quarterStartMonth + 3, 0, 23, 59, 59);
    } else if (preset === 'THIS_YEAR') {
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0);
      end = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
    } else {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    }

    return {
      fromDate: this.toLocalIsoDateTime(start),
      toDate: this.toLocalIsoDateTime(end),
    };
  }

  private toLocalIsoDateTime(date: Date): string {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  private formatDisplayDate(isoDate: string): string {
    const parts = isoDate.split('-');
    if (parts.length !== 3) {
      return isoDate;
    }
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  private getDefaultFromDate(): string {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
  }

  private getDefaultToDate(): string {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }
}
