import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Category } from '../../../core/models/category.model';
import { Transaction } from '../../../core/models/transaction.model';
import { Wallet } from '../../../core/models/wallet.model';
import { TransactionService } from '../../../core/services/transaction.service';
import { TransactionCreateModal } from './transaction-create-modal';

describe('TransactionCreateModal Component', () => {
  const sampleWallets: Wallet[] = [
    { walletId: 1, walletName: 'Ví Tiền Mặt', walletType: 'CASH', balance: 500000, isActive: true },
    { walletId: 2, walletName: 'Ví Ngân Hàng', walletType: 'BANK_ACCOUNT', balance: 1500000, isActive: true },
  ];

  const sampleCategories: Category[] = [
    { categoryId: 3, userId: 1, categoryName: 'Ăn sáng', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 4, userId: 1, categoryName: 'Di chuyển', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 5, userId: null, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
  ];

  function setup(createResult = of<Transaction>({
    transactionId: 201,
    walletId: 1,
    walletName: 'Ví Tiền Mặt',
    destinationWalletId: null,
    destinationWalletName: null,
    categoryId: 3,
    categoryName: 'Ăn sáng',
    transactionType: 'EXPENSE',
    amount: 100000,
    transactionDate: '2026-12-18T08:00:00',
    note: 'Cà phê sáng',
  })) {
    const transactionService = {
      createTransaction: vi.fn().mockReturnValue(createResult),
    };

    TestBed.configureTestingModule({
      imports: [TransactionCreateModal],
      providers: [
        provideRouter([]),
        { provide: TransactionService, useValue: transactionService },
      ],
    });

    const fixture = TestBed.createComponent(TransactionCreateModal);
    fixture.componentRef.setInput('wallets', sampleWallets);
    fixture.componentRef.setInput('categories', sampleCategories);
    fixture.detectChanges();
    return { fixture, transactionService };
  }

  it('should default to EXPENSE type and filter expense categories only', () => {
    const { fixture } = setup();
    const component = fixture.componentInstance;

    expect(component['selectedType']()).toBe('EXPENSE');
    expect(component['filteredCategories']().map((c) => c.categoryName)).toEqual([
      'Ăn sáng',
      'Di chuyển',
    ]);
    expect(component['createForm'].controls.walletId.value).toBe(1);
    expect(component['createForm'].controls.categoryId.value).toBe(3);
  });

  it('should update categories and projected balance when switching to INCOME', () => {
    const { fixture } = setup();
    const component = fixture.componentInstance;

    component['selectType']('INCOME');
    component['createForm'].controls.amount.setValue(250000);
    fixture.detectChanges();

    expect(component['selectedType']()).toBe('INCOME');
    expect(component['filteredCategories']().map((c) => c.categoryName)).toEqual(['Lương']);
    expect(component['createForm'].controls.categoryId.value).toBe(5);
    expect(component['projectedBalance']()).toBe(750000);
  });

  it('should block submission and show warning when EXPENSE exceeds wallet balance', () => {
    const { fixture, transactionService } = setup();
    const component = fixture.componentInstance;

    component['createForm'].controls.amount.setValue(900000);
    fixture.detectChanges();

    expect(component['isInsufficientBalance']()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Số dư ví không đủ cho khoản chi này.');

    component['onSubmit']();
    expect(transactionService.createTransaction).not.toHaveBeenCalled();
  });

  it('should apply quick amount chip value to amount control', () => {
    const { fixture } = setup();
    const component = fixture.componentInstance;
    const chips = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      '.quick-chip',
    );

    chips[1].click();
    fixture.detectChanges();

    expect(component['createForm'].controls.amount.value).toBe(100000);
    expect(component['projectedBalance']()).toBe(400000);
  });

  it('should submit valid payload and emit created event', () => {
    const { fixture, transactionService } = setup();
    const component = fixture.componentInstance;
    const createdSpy = vi.fn();
    component.created.subscribe(createdSpy);

    component['createForm'].patchValue({
      walletId: 1,
      categoryId: 3,
      amount: 100000,
      note: 'Cà phê sáng',
    });
    component['onSubmit']();
    fixture.detectChanges();

    expect(transactionService.createTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        walletId: 1,
        categoryId: 3,
        transactionType: 'EXPENSE',
        amount: 100000,
        note: 'Cà phê sáng',
      }),
    );
    expect(createdSpy).toHaveBeenCalledTimes(1);
  });

  it('should show inline error alert when API call fails', () => {
    const { fixture } = setup(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { message: 'Danh mục không hợp lệ' },
          }),
      ),
    );
    const component = fixture.componentInstance;

    component['createForm'].patchValue({
      walletId: 1,
      categoryId: 3,
      amount: 50000,
    });
    component['onSubmit']();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.form-alert')?.textContent).toContain(
      'Danh mục không hợp lệ',
    );
  });
});
