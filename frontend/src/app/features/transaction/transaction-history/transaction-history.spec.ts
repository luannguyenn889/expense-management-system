import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Category } from '../../../core/models/category.model';
import {
  Transaction,
  TransactionPageResponse,
} from '../../../core/models/transaction.model';
import { Wallet } from '../../../core/models/wallet.model';
import { BudgetAlertStateService } from '../../../core/services/budget-alert-state.service';
import { CategoryService } from '../../../core/services/category.service';
import { TransactionService } from '../../../core/services/transaction.service';
import { WalletService } from '../../../core/services/wallet.service';
import { TransactionHistory } from './transaction-history';

describe('TransactionHistory Component', () => {
  const sampleWallets: Wallet[] = [
    { walletId: 1, walletName: 'Ví Tiền Mặt', walletType: 'CASH', balance: 1000000, isActive: true },
    { walletId: 2, walletName: 'Ví Ngân Hàng', walletType: 'BANK_ACCOUNT', balance: 500000, isActive: true },
  ];

  const sampleCategories: Category[] = [
    { categoryId: 5, userId: null, categoryName: 'Nạp tiền', categoryType: 'INCOME', isActive: true },
    { categoryId: 3, userId: 1, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
  ];

  const sampleTransactions: Transaction[] = [
    {
      transactionId: 100,
      walletId: 1,
      walletName: 'Ví Tiền Mặt',
      destinationWalletId: null,
      destinationWalletName: null,
      categoryId: 3,
      categoryName: 'Ăn uống',
      transactionType: 'EXPENSE',
      amount: 55000,
      transactionDate: '2026-12-01T12:30:00',
      note: 'Cơm trưa',
    },
    {
      transactionId: 101,
      walletId: 1,
      walletName: 'Ví Tiền Mặt',
      destinationWalletId: 2,
      destinationWalletName: 'Ví Ngân Hàng',
      categoryId: null,
      categoryName: null,
      transactionType: 'TRANSFER',
      amount: 200000,
      transactionDate: '2026-12-01T09:00:00',
      note: 'Chuyển tiết kiệm',
    },
  ];

  const samplePage: TransactionPageResponse = {
    items: sampleTransactions,
    page: 0,
    size: 10,
    totalElements: 2,
    totalPages: 1,
  };

  function setup(historyResult = of(samplePage)) {
    const budgetAlertState = { refreshAlerts: vi.fn() };
    const transactionService = {
      getTransactions: vi.fn().mockReturnValue(historyResult),
      createTransaction: vi.fn().mockReturnValue(
        of({
          transactionId: 201,
          walletId: 1,
          walletName: 'Ví Tiền Mặt',
          destinationWalletId: null,
          destinationWalletName: null,
          categoryId: 3,
          categoryName: 'Ăn uống',
          transactionType: 'EXPENSE',
          amount: 45000,
          transactionDate: '2026-12-18T08:00:00',
          note: 'Ăn sáng',
        }),
      ),
      depositToWallet: vi.fn().mockReturnValue(
        of({
          transactionId: 102,
          walletId: 1,
          walletName: 'Ví Tiền Mặt',
          destinationWalletId: null,
          destinationWalletName: null,
          categoryId: 5,
          categoryName: 'Nạp tiền',
          transactionType: 'INCOME',
          amount: 500000,
          transactionDate: '2026-12-01T14:00:00',
          note: 'Nạp thêm',
        }),
      ),
      updateTransaction: vi.fn().mockReturnValue(
        of({
          ...sampleTransactions[0],
          amount: 75000,
          note: 'Cơm trưa + trà đá',
        }),
      ),
    };

    const walletService = {
      getWallets: vi.fn().mockReturnValue(of(sampleWallets)),
    };

    const categoryService = {
      getCategories: vi.fn().mockReturnValue(of(sampleCategories)),
    };

    TestBed.configureTestingModule({
      imports: [TransactionHistory],
      providers: [
        provideRouter([]),
        { provide: TransactionService, useValue: transactionService },
        { provide: WalletService, useValue: walletService },
        { provide: CategoryService, useValue: categoryService },
        { provide: BudgetAlertStateService, useValue: budgetAlertState },
      ],
    });

    const fixture = TestBed.createComponent(TransactionHistory);
    fixture.detectChanges();
    return { fixture, transactionService, budgetAlertState };
  }

  it('should render transaction list with income/expense/transfer styling', () => {
    const { fixture } = setup();
    const el = fixture.nativeElement as HTMLElement;

    const items = el.querySelectorAll('.tx-item');
    expect(items.length).toBe(2);
    expect(el.textContent).toContain('Ăn uống');
    expect(el.textContent).toContain('Ví Tiền Mặt → Ví Ngân Hàng');
    expect(el.textContent).toContain('-55.000');
  });

  it('should submit filter form and call getTransactions with selected criteria', () => {
    const { fixture, transactionService } = setup();
    const component = fixture.componentInstance;

    component['filterForm'].patchValue({
      walletId: 1,
      transactionType: 'EXPENSE',
      keyword: 'Cơm',
    });
    component['onFilterSubmit']();
    fixture.detectChanges();

    expect(transactionService.getTransactions).toHaveBeenLastCalledWith(
      expect.objectContaining({
        walletId: 1,
        transactionType: 'EXPENSE',
        keyword: 'Cơm',
        page: 0,
      }),
    );
  });

  it('should open deposit modal and submit deposit request', () => {
    const { fixture, transactionService } = setup();
    const component = fixture.componentInstance;

    component['openDepositModal']();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#deposit-modal-title')).not.toBeNull();

    component['depositForm'].patchValue({
      walletId: 1,
      amount: 500000,
      note: 'Nạp thêm',
    });
    component['onDepositSubmit']();
    fixture.detectChanges();

    expect(transactionService.depositToWallet).toHaveBeenCalledWith({
      walletId: 1,
      amount: 500000,
      categoryId: undefined,
      note: 'Nạp thêm',
    });
    expect(fixture.nativeElement.textContent).toContain('Đã nạp 500.000 đ');
  });

  it('should open edit modal and submit updated transaction', () => {
    const { fixture, transactionService } = setup();
    const component = fixture.componentInstance;

    component['openEditModal'](sampleTransactions[0]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#edit-tx-modal-title')).not.toBeNull();

    component['editForm'].patchValue({
      amount: 75000,
      categoryId: 3,
      note: 'Cơm trưa + trà đá',
    });
    component['onEditSubmit']();
    fixture.detectChanges();

    expect(transactionService.updateTransaction).toHaveBeenCalledWith(100, {
      amount: 75000,
      categoryId: 3,
      transactionDate: '2026-12-01T12:30:00',
      note: 'Cơm trưa + trà đá',
    });
    expect(fixture.nativeElement.textContent).toContain('Đã cập nhật thông tin giao dịch');
  });

  it('should show error state when loading history fails', () => {
    const { fixture } = setup(throwError(() => new Error('Không thể kết nối máy chủ')));
    expect(fixture.nativeElement.textContent).toContain('Không thể kết nối máy chủ');
  });

  it('should show validation error when fromDate is after toDate', () => {
    const { fixture, transactionService } = setup();
    const component = fixture.componentInstance;
    const initialCalls = transactionService.getTransactions.mock.calls.length;

    component['filterForm'].patchValue({
      fromDate: '2026-12-15',
      toDate: '2026-12-01',
    });
    component['onFilterSubmit']();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Ngày bắt đầu không được sau ngày kết thúc.',
    );
    expect(transactionService.getTransactions).toHaveBeenCalledTimes(initialCalls);
  });

  it('should reset filters and reload page 0', () => {
    const { fixture, transactionService } = setup();
    const component = fixture.componentInstance;

    component['filterForm'].patchValue({
      walletId: 1,
      keyword: 'Cơm',
    });
    component['resetFilters']();
    fixture.detectChanges();

    expect(component['filterForm'].controls.walletId.value).toBeNull();
    expect(component['filterForm'].controls.keyword.value).toBe('');
    expect(transactionService.getTransactions).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 0, keyword: undefined, walletId: null }),
    );
  });

  it('should navigate between pages when pagination is rendered', () => {
    const { fixture, transactionService } = setup(
      of({
        items: sampleTransactions,
        page: 0,
        size: 10,
        totalElements: 20,
        totalPages: 2,
      }),
    );
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Trang 1 / 2');
    const pageButtons = el.querySelectorAll<HTMLButtonElement>('.pagination-bar button');
    expect(pageButtons[0].disabled).toBe(true);
    expect(pageButtons[1].disabled).toBe(false);

    pageButtons[1].click();
    fixture.detectChanges();

    expect(transactionService.getTransactions).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1 }),
    );
  });

  it('should hide category select when editing a TRANSFER transaction', () => {
    const { fixture } = setup();
    const component = fixture.componentInstance;

    component['openEditModal'](sampleTransactions[1]);
    fixture.detectChanges();

    const modal = (fixture.nativeElement as HTMLElement).querySelector('.modal-card')!;
    expect(modal.querySelector('select')).toBeNull();
  });

  it('should show empty state when no transactions match filter', () => {
    const { fixture } = setup(
      of({
        items: [],
        page: 0,
        size: 10,
        totalElements: 0,
        totalPages: 0,
      }),
    );

    expect(fixture.nativeElement.textContent).toContain('Chưa có giao dịch phù hợp');
  });

  it('should open create transaction modal when clicking Thêm giao dịch button', () => {
    const { fixture } = setup();
    const el = fixture.nativeElement as HTMLElement;
    const addButton = Array.from(el.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Thêm giao dịch'),
    );

    addButton?.click();
    fixture.detectChanges();

    expect(el.querySelector('#create-tx-modal-title')).not.toBeNull();
  });

  it('should refresh history, wallets, and budget alerts after creating a transaction', () => {
    const { fixture, transactionService, budgetAlertState } = setup();
    const component = fixture.componentInstance;

    component['openCreateModal']();
    fixture.detectChanges();

    component['onTransactionCreated']({
      transactionId: 201,
      walletId: 1,
      walletName: 'Ví Tiền Mặt',
      destinationWalletId: null,
      destinationWalletName: null,
      categoryId: 3,
      categoryName: 'Ăn uống',
      transactionType: 'EXPENSE',
      amount: 45000,
      transactionDate: '2026-12-18T08:00:00',
      note: 'Ăn sáng',
    });
    fixture.detectChanges();

    expect(component['showCreateModal']()).toBe(false);
    expect(budgetAlertState.refreshAlerts).toHaveBeenCalledTimes(1);
    expect(transactionService.getTransactions).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('Đã ghi nhận khoản chi 45.000 đ (Ăn uống).');
  });
});
