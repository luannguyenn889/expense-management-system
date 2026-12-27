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
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { Category } from '../../../core/models/category.model';
import {
  Transaction,
  TransactionFilter,
  TransactionType,
} from '../../../core/models/transaction.model';
import { Wallet } from '../../../core/models/wallet.model';
import { BudgetAlertStateService } from '../../../core/services/budget-alert-state.service';
import { CategoryService } from '../../../core/services/category.service';
import { TransactionService } from '../../../core/services/transaction.service';
import { WalletService } from '../../../core/services/wallet.service';
import { getErrorMessage } from '../../../core/utils/error-message.util';
import { CurrencyVndPipe } from '../../../shared/pipes/currency-vnd.pipe';
import { TransactionCreateModal } from '../transaction-create-modal/transaction-create-modal';

const MAX_AMOUNT = 9_999_999_999_999;

@Component({
  selector: 'app-transaction-history',
  imports: [ReactiveFormsModule, CurrencyVndPipe, RouterLink, TransactionCreateModal],
  templateUrl: './transaction-history.html',
  styleUrl: './transaction-history.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransactionHistory implements OnInit {
  private readonly transactionService = inject(TransactionService);
  private readonly walletService = inject(WalletService);
  private readonly categoryService = inject(CategoryService);
  private readonly budgetAlertState = inject(BudgetAlertStateService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly wallets = signal<Wallet[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly transactions = signal<Transaction[]>([]);
  protected readonly page = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly totalElements = signal(0);
  protected readonly totalPages = signal(0);

  protected readonly isLoading = signal(true);
  protected readonly isSubmittingModal = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly feedback = signal<{ type: 'success' | 'error'; message: string } | null>(null);

  protected readonly showCreateModal = signal(false);
  protected readonly showDepositModal = signal(false);
  protected readonly editingTransaction = signal<Transaction | null>(null);

  protected readonly activeWallets = computed(() =>
    this.wallets().filter((wallet) => wallet.isActive !== false),
  );
  protected readonly incomeCategories = computed(() =>
    this.categories().filter(
      (category) => category.isActive !== false && category.categoryType === 'INCOME',
    ),
  );
  protected readonly editCategoryOptions = computed(() => {
    const target = this.editingTransaction();
    if (!target || target.transactionType === 'TRANSFER') {
      return [];
    }
    return this.categories().filter(
      (category) =>
        category.isActive !== false && category.categoryType === target.transactionType,
    );
  });

  protected readonly filterForm = this.formBuilder.group({
    walletId: this.formBuilder.control<number | null>(null),
    categoryId: this.formBuilder.control<number | null>(null),
    transactionType: this.formBuilder.nonNullable.control<TransactionType | ''>(''),
    fromDate: this.formBuilder.nonNullable.control(''),
    toDate: this.formBuilder.nonNullable.control(''),
    keyword: this.formBuilder.nonNullable.control(''),
  });

  protected readonly depositForm = this.formBuilder.group({
    walletId: this.formBuilder.control<number | null>(null, Validators.required),
    amount: this.formBuilder.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(MAX_AMOUNT),
    ]),
    categoryId: this.formBuilder.control<number | null>(null),
    note: this.formBuilder.nonNullable.control('', Validators.maxLength(500)),
  });

  protected readonly editForm = this.formBuilder.group({
    amount: this.formBuilder.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(MAX_AMOUNT),
    ]),
    categoryId: this.formBuilder.control<number | null>(null),
    transactionDate: this.formBuilder.nonNullable.control(''),
    note: this.formBuilder.nonNullable.control('', Validators.maxLength(500)),
  });

  ngOnInit(): void {
    this.loadInitialData();
  }

  protected loadInitialData(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    forkJoin({
      wallets: this.walletService.getWallets().pipe(catchError(() => of([] as Wallet[]))),
      categories: this.categoryService.getCategories().pipe(catchError(() => of([] as Category[]))),
      history: this.transactionService.getTransactions(this.buildFilter(0)),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: ({ wallets, categories, history }) => {
          this.wallets.set(wallets);
          this.categories.set(categories);
          this.applyPageResponse(history);
        },
        error: (error: unknown) =>
          this.errorMessage.set(
            getErrorMessage(error, 'Không thể tải lịch sử giao dịch. Vui lòng thử lại.'),
          ),
      });
  }

  protected loadTransactions(targetPage = this.page()): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.transactionService
      .getTransactions(this.buildFilter(targetPage))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (response) => this.applyPageResponse(response),
        error: (error: unknown) =>
          this.errorMessage.set(
            getErrorMessage(error, 'Không thể tải lịch sử giao dịch. Vui lòng thử lại.'),
          ),
      });
  }

  protected onFilterSubmit(): void {
    this.feedback.set(null);
    const { fromDate, toDate } = this.filterForm.getRawValue();
    if (fromDate && toDate && fromDate > toDate) {
      this.feedback.set({
        type: 'error',
        message: 'Ngày bắt đầu không được sau ngày kết thúc.',
      });
      return;
    }
    this.loadTransactions(0);
  }

  protected resetFilters(): void {
    this.feedback.set(null);
    this.filterForm.reset({
      walletId: null,
      categoryId: null,
      transactionType: '',
      fromDate: '',
      toDate: '',
      keyword: '',
    });
    this.loadTransactions(0);
  }

  protected goToPage(nextPage: number): void {
    if (nextPage < 0 || nextPage >= this.totalPages()) return;
    this.loadTransactions(nextPage);
  }

  protected openCreateModal(): void {
    this.feedback.set(null);
    this.showCreateModal.set(true);
  }

  protected closeCreateModal(): void {
    this.showCreateModal.set(false);
  }

  protected onTransactionCreated(created: Transaction): void {
    this.showCreateModal.set(false);
    const kindLabel = created.transactionType === 'EXPENSE' ? 'khoản chi' : 'khoản thu';
    const categoryLabel = created.categoryName ? ` (${created.categoryName})` : '';
    this.feedback.set({
      type: 'success',
      message: `Đã ghi nhận ${kindLabel} ${created.amount.toLocaleString('vi-VN')} đ${categoryLabel}.`,
    });
    this.refreshWalletsAndHistory(0);
    this.budgetAlertState.refreshAlerts();
  }

  protected openDepositModal(): void {
    this.feedback.set(null);
    const firstActive = this.activeWallets()[0]?.walletId ?? null;
    this.depositForm.reset({
      walletId: firstActive,
      amount: null,
      categoryId: null,
      note: '',
    });
    this.showDepositModal.set(true);
  }

  protected closeDepositModal(): void {
    if (!this.isSubmittingModal()) {
      this.showDepositModal.set(false);
    }
  }

  protected onDepositSubmit(): void {
    if (this.depositForm.invalid) {
      this.depositForm.markAllAsTouched();
      return;
    }

    const raw = this.depositForm.getRawValue();
    if (raw.walletId === null || raw.amount === null) return;

    this.isSubmittingModal.set(true);
    this.feedback.set(null);

    this.transactionService
      .depositToWallet({
        walletId: raw.walletId,
        amount: raw.amount,
        categoryId: raw.categoryId ?? undefined,
        note: raw.note.trim() || undefined,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmittingModal.set(false)),
      )
      .subscribe({
        next: (created) => {
          this.showDepositModal.set(false);
          this.feedback.set({
            type: 'success',
            message: `Đã nạp ${created.amount.toLocaleString('vi-VN')} đ vào ví "${created.walletName ?? ''}".`,
          });
          this.refreshWalletsAndHistory(0);
          this.budgetAlertState.refreshAlerts();
        },
        error: (error: unknown) =>
          this.feedback.set({
            type: 'error',
            message: getErrorMessage(error, 'Nạp tiền vào ví thất bại. Vui lòng thử lại.'),
          }),
      });
  }

  protected openEditModal(transaction: Transaction): void {
    this.feedback.set(null);
    this.editingTransaction.set(transaction);
    this.editForm.reset({
      amount: transaction.amount,
      categoryId: transaction.categoryId,
      transactionDate: this.toDateTimeLocal(transaction.transactionDate),
      note: transaction.note ?? '',
    });
  }

  protected closeEditModal(): void {
    if (!this.isSubmittingModal()) {
      this.editingTransaction.set(null);
    }
  }

  protected onEditSubmit(): void {
    const target = this.editingTransaction();
    if (!target) return;

    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }

    const raw = this.editForm.getRawValue();
    if (raw.amount === null) return;

    this.isSubmittingModal.set(true);
    this.feedback.set(null);

    this.transactionService
      .updateTransaction(target.transactionId, {
        amount: raw.amount,
        categoryId:
          target.transactionType === 'TRANSFER' ? undefined : (raw.categoryId ?? undefined),
        transactionDate: raw.transactionDate ? `${raw.transactionDate}:00` : undefined,
        note: raw.note.trim(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmittingModal.set(false)),
      )
      .subscribe({
        next: () => {
          this.editingTransaction.set(null);
          this.feedback.set({
            type: 'success',
            message: 'Đã cập nhật thông tin giao dịch và đồng bộ số dư ví.',
          });
          this.refreshWalletsAndHistory(this.page());
          this.budgetAlertState.refreshAlerts();
        },
        error: (error: unknown) =>
          this.feedback.set({
            type: 'error',
            message: getErrorMessage(error, 'Không thể chỉnh sửa giao dịch. Vui lòng thử lại.'),
          }),
      });
  }

  protected formatTransactionDate(isoDate: string): string {
    if (!isoDate) return '';
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return isoDate;
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  protected getTypeLabel(type: TransactionType): string {
    switch (type) {
      case 'INCOME':
        return 'Thu nhập';
      case 'EXPENSE':
        return 'Chi tiêu';
      case 'TRANSFER':
        return 'Chuyển tiền';
    }
  }

  private buildFilter(targetPage: number): TransactionFilter {
    const raw = this.filterForm.getRawValue();
    return {
      walletId: raw.walletId,
      categoryId: raw.categoryId,
      transactionType: raw.transactionType,
      fromDate: raw.fromDate ? `${raw.fromDate}T00:00:00` : undefined,
      toDate: raw.toDate ? `${raw.toDate}T23:59:59` : undefined,
      keyword: raw.keyword.trim() || undefined,
      page: targetPage,
      size: this.pageSize(),
    };
  }

  private applyPageResponse(response: {
    items: Transaction[];
    page: number;
    totalElements: number;
    totalPages: number;
  }): void {
    this.transactions.set(response.items);
    this.page.set(response.page);
    this.totalElements.set(response.totalElements);
    this.totalPages.set(response.totalPages);
  }

  private refreshWalletsAndHistory(targetPage: number): void {
    forkJoin({
      wallets: this.walletService.getWallets().pipe(catchError(() => of(this.wallets()))),
      history: this.transactionService.getTransactions(this.buildFilter(targetPage)),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ wallets, history }) => {
          this.wallets.set(wallets);
          this.applyPageResponse(history);
        },
        error: (error: unknown) =>
          this.errorMessage.set(
            getErrorMessage(error, 'Không thể làm mới lịch sử giao dịch.'),
          ),
      });
  }

  private toDateTimeLocal(isoDate: string): string {
    if (!isoDate) return '';
    return isoDate.slice(0, 16);
  }
}
