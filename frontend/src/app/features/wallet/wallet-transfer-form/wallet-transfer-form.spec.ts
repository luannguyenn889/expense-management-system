import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { WalletTransferResponse } from '../../../core/models/transaction.model';
import { Wallet } from '../../../core/models/wallet.model';
import { TransactionService } from '../../../core/services/transaction.service';
import { WalletTransferForm } from './wallet-transfer-form';

describe('WalletTransferForm Component', () => {
  const sampleWallets: Wallet[] = [
    { walletId: 1, walletName: 'Ví Tiền Mặt', walletType: 'CASH', balance: 1000000, isActive: true },
    { walletId: 2, walletName: 'Ví Ngân Hàng', walletType: 'BANK_ACCOUNT', balance: 500000, isActive: true },
    { walletId: 3, walletName: 'Ví Đã Khóa', walletType: 'MOMO', balance: 300000, isActive: false },
  ];

  function setup(transferResult = of<WalletTransferResponse>({
    transaction: {
      transactionId: 10,
      walletId: 1,
      walletName: 'Ví Tiền Mặt',
      destinationWalletId: 2,
      destinationWalletName: 'Ví Ngân Hàng',
      categoryId: null,
      categoryName: null,
      transactionType: 'TRANSFER',
      amount: 250000,
      transactionDate: '2026-12-01T10:00:00',
      note: 'Chuyển thử',
    },
    sourceWalletId: 1,
    sourceWalletName: 'Ví Tiền Mặt',
    sourceWalletBalance: 750000,
    destinationWalletId: 2,
    destinationWalletName: 'Ví Ngân Hàng',
    destinationWalletBalance: 750000,
  })) {
    const transactionService = {
      transferBetweenWallets: vi.fn().mockReturnValue(transferResult),
    };

    TestBed.configureTestingModule({
      imports: [WalletTransferForm],
      providers: [{ provide: TransactionService, useValue: transactionService }],
    });

    const fixture = TestBed.createComponent(WalletTransferForm);
    fixture.componentRef.setInput('wallets', sampleWallets);
    fixture.detectChanges();
    return { fixture, transactionService };
  }

  it('should filter out inactive wallets and exclude selected source wallet from destination options', () => {
    const { fixture } = setup();
    const el = fixture.nativeElement as HTMLElement;
    const selects = el.querySelectorAll<HTMLSelectElement>('select');
    const sourceOptions = Array.from(selects[0].options).map((opt) => opt.textContent);

    expect(sourceOptions.join(' ')).toContain('Ví Tiền Mặt');
    expect(sourceOptions.join(' ')).toContain('Ví Ngân Hàng');
    expect(sourceOptions.join(' ')).not.toContain('Ví Đã Khóa');

    // Chọn Ví Tiền Mặt ở ô Ví nguồn qua DOM select
    selects[0].selectedIndex = 1;
    selects[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const destOptions = Array.from(selects[1].options).map((opt) => opt.textContent);
    expect(destOptions.join(' ')).not.toContain('Ví Tiền Mặt');
    expect(destOptions.join(' ')).toContain('Ví Ngân Hàng');
  });

  it('should reject transfer amount exceeding source wallet balance', () => {
    const { fixture, transactionService } = setup();
    const component = fixture.componentInstance;

    component['transferForm'].patchValue({
      sourceWalletId: 1,
      destinationWalletId: 2,
      amount: 2000000,
    });
    component['selectedSourceWalletId'].set(1);
    component['requestConfirmation']();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Số tiền chuyển không được vượt quá số dư ví nguồn.');
    expect(fixture.nativeElement.querySelector('.transfer-confirm-dialog')).toBeNull();
    expect(transactionService.transferBetweenWallets).not.toHaveBeenCalled();
  });

  it('should open confirmation dialog and execute transfer on confirm', () => {
    const { fixture, transactionService } = setup();
    const component = fixture.componentInstance;
    const emitSpy = vi.spyOn(component.transferCompleted, 'emit');

    component['selectedSourceWalletId'].set(1);
    component['transferForm'].patchValue({
      sourceWalletId: 1,
      destinationWalletId: 2,
      amount: 250000,
      note: 'Chuyển thử',
    });
    component['requestConfirmation']();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.transfer-confirm-dialog')).not.toBeNull();

    const confirmBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.confirm-submit-btn',
    )!;
    confirmBtn.click();
    fixture.detectChanges();

    expect(transactionService.transferBetweenWallets).toHaveBeenCalledWith({
      sourceWalletId: 1,
      destinationWalletId: 2,
      amount: 250000,
      note: 'Chuyển thử',
    });
    expect(emitSpy).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('Đã chuyển 250.000 đ');
  });

  it('should display error message when transfer fails', () => {
    const { fixture } = setup(throwError(() => new Error('Số dư ví nguồn không đủ')));
    const component = fixture.componentInstance;

    component['selectedSourceWalletId'].set(1);
    component['transferForm'].patchValue({
      sourceWalletId: 1,
      destinationWalletId: 2,
      amount: 250000,
    });
    component['confirmTransfer']();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Số dư ví nguồn không đủ');
  });

  it('should show hint when fewer than 2 active wallets exist', () => {
    const { fixture } = setup();
    fixture.componentRef.setInput('wallets', [sampleWallets[0], sampleWallets[2]]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Cần ít nhất 2 ví đang hoạt động để thực hiện chuyển tiền nội bộ.',
    );
    expect((fixture.nativeElement as HTMLElement).querySelector('form')).toBeNull();
  });

  it('should clear destination wallet if user selects the same wallet as source', () => {
    const { fixture } = setup();
    const component = fixture.componentInstance;
    const selects = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLSelectElement>(
      'select',
    );

    // Ban đầu chọn Ví nguồn = 1 (index 1) và Ví đích = 2
    selects[0].selectedIndex = 1;
    selects[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    component['transferForm'].controls.destinationWalletId.setValue(2);
    fixture.detectChanges();

    // Đổi Ví nguồn sang 2 (index 2, trùng với Ví đích đang chọn)
    selects[0].selectedIndex = 2;
    selects[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(component['transferForm'].controls.sourceWalletId.value).toBe(2);
    expect(component['transferForm'].controls.destinationWalletId.value).toBeNull();
  });

  it('should dismiss confirmation dialog when clicking cancel without calling service', () => {
    const { fixture, transactionService } = setup();
    const component = fixture.componentInstance;

    component['selectedSourceWalletId'].set(1);
    component['transferForm'].patchValue({
      sourceWalletId: 1,
      destinationWalletId: 2,
      amount: 100000,
    });
    component['requestConfirmation']();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.transfer-confirm-dialog')).not.toBeNull();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('.confirm-cancel-btn')!
      .click();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.transfer-confirm-dialog')).toBeNull();
    expect(transactionService.transferBetweenWallets).not.toHaveBeenCalled();
  });

  it('should format amount input with thousand separators and reject empty amount', () => {
    const { fixture } = setup();
    const component = fixture.componentInstance;
    const amountInput = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'input[inputmode="numeric"]',
    )!;

    amountInput.value = '250000';
    amountInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component['transferForm'].controls.amount.value).toBe(250000);
    expect(component['amountDisplay']()).toBe('250.000');

    amountInput.value = '';
    amountInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component['transferForm'].controls.amount.value).toBeNull();
    expect(component['amountDisplay']()).toBe('');
  });
});
