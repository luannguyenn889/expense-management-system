import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { TransactionService } from '../../../core/services/transaction.service';
import { WalletService } from '../../../core/services/wallet.service';
import { WalletList } from './wallet-list';

describe('WalletList Component (17 Test Cases)', () => {
  // ==========================================
  // NHÓM 1: EMPTY STATE & NAVIGATION (TC01 - TC02)
  // ==========================================

  it('TC01: should show empty state illustration when user has no wallets', async () => {
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of([])),
      createWallet: vi.fn(),
      deactivateWallet: vi.fn(),
      deleteWallet: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(walletService.getWallets).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('Bạn chưa có ví nào');
    expect(fixture.nativeElement.textContent).toContain('Tạo ví đầu tiên để bắt đầu quản lý tài chính của mình.');
  });

  it('TC02: should render navigation link back to dashboard', async () => {
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of([])),
      createWallet: vi.fn(),
      deactivateWallet: vi.fn(),
      deleteWallet: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const homeLink = fixture.nativeElement.querySelector('.wallet-add-action') as HTMLAnchorElement;
    expect(homeLink).not.toBeNull();
    expect(homeLink.textContent).toContain('Về trang chủ');
    expect(homeLink.getAttribute('href')).toBe('/dashboard');
  });

  // ==========================================
  // NHÓM 2: RENDERING, TOTAL BALANCE & FORMAT (TC03 - TC08)
  // ==========================================

  it('TC03: should render correct count of wallet items in the list', async () => {
    const wallets = [
      { walletId: 1, walletName: 'Ví 1', balance: 100000, walletType: 'BANK_ACCOUNT', isActive: true },
      { walletId: 2, walletName: 'Ví 2', balance: 200000, walletType: 'CASH', isActive: true },
      { walletId: 3, walletName: 'Ví 3', balance: 300000, walletType: 'MOMO', isActive: true },
    ];
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of(wallets)),
      createWallet: vi.fn(),
      deactivateWallet: vi.fn(),
      deleteWallet: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const items = fixture.nativeElement.querySelectorAll('.wallet-item');
    expect(items.length).toBe(3);
    expect(fixture.nativeElement.querySelector('.wallet-count').textContent).toBe('3');
  });

  it('TC04: should compute and display correct totalBalance for multiple wallets', async () => {
    const wallets = [
      { walletId: 1, walletName: 'Ví 1', balance: 500000, walletType: 'BANK_ACCOUNT', isActive: true },
      { walletId: 2, walletName: 'Ví 2', balance: 1000000, walletType: 'CASH', isActive: true },
      { walletId: 3, walletName: 'Ví 3', balance: 2000000, walletType: 'MOMO', isActive: true },
    ];
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of(wallets)),
      createWallet: vi.fn(),
      deactivateWallet: vi.fn(),
      deleteWallet: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance['totalBalance']()).toBe(3500000);
    expect(fixture.nativeElement.querySelector('.balance-banner-copy strong').textContent).toContain('3.500.000');
  });

  it('TC05: should format individual wallet balances in Vietnamese dong currency', async () => {
    const wallets = [{ walletId: 10, walletName: 'Ví chi tiêu', balance: 1250000, walletType: 'BANK_ACCOUNT', isActive: true }];
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of(wallets)),
      createWallet: vi.fn(),
      deactivateWallet: vi.fn(),
      deleteWallet: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const balanceEl = fixture.nativeElement.querySelector('.wallet-balance');
    expect(balanceEl.textContent).toContain('1.250.000');
  });

  it('TC06: should render appropriate icon and label for BANK_ACCOUNT wallet type', async () => {
    const wallets = [{ walletId: 1, walletName: 'Vietcombank', balance: 500000, walletType: 'BANK_ACCOUNT', isActive: true }];
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of(wallets)),
      createWallet: vi.fn(),
      deactivateWallet: vi.fn(),
      deleteWallet: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Tài khoản ngân hàng');
    expect(fixture.nativeElement.querySelector('.wallet-icon').textContent).toContain('account_balance');
  });

  it('TC07: should render appropriate icon and label for CASH wallet type', async () => {
    const wallets = [{ walletId: 2, walletName: 'Tiền trong túi', balance: 200000, walletType: 'CASH', isActive: true }];
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of(wallets)),
      createWallet: vi.fn(),
      deactivateWallet: vi.fn(),
      deleteWallet: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Tiền mặt');
    expect(fixture.nativeElement.querySelector('.wallet-icon').textContent).toContain('payments');
  });

  it('TC08: should render appropriate icon and label for MOMO wallet type', async () => {
    const wallets = [{ walletId: 3, walletName: 'Ví MoMo', balance: 150000, walletType: 'MOMO', isActive: true }];
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of(wallets)),
      createWallet: vi.fn(),
      deactivateWallet: vi.fn(),
      deleteWallet: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Ví MoMo');
    expect(fixture.nativeElement.querySelector('.wallet-icon').textContent).toContain('account_balance_wallet');
  });

  // ==========================================
  // NHÓM 3: WALLET ACTIONS (EDIT & STATUS) (TC09 - TC17)
  // ==========================================

  it('TC09: should display edit and deactivate buttons for active wallets', async () => {
    const wallets = [{ walletId: 1, walletName: 'Ví hoạt động', balance: 100000, walletType: 'CASH', isActive: true }];
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of(wallets)),
      createWallet: vi.fn(),
      updateWallet: vi.fn(),
      updateWalletStatus: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('.wallet-action-button');
    expect(buttons.length).toBe(2);
    expect(buttons[0].textContent).toContain('Chỉnh sửa');
    expect(buttons[1].textContent).toContain('Ngừng sử dụng');
  });

  it('TC10: should keep inactive wallets visible with an activate action', async () => {
    const wallets = [{ walletId: 2, walletName: 'Ví đã ngưng', balance: 50000, walletType: 'CASH', isActive: false }];
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of(wallets)),
      createWallet: vi.fn(),
      updateWallet: vi.fn(),
      updateWalletStatus: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('.wallet-action-button');
    expect(buttons.length).toBe(2);
    expect(buttons[0].textContent).toContain('Chỉnh sửa');
    expect(buttons[1].textContent).toContain('Kích hoạt');
    expect(fixture.nativeElement.textContent).toContain('Đã tạm ngưng');
  });

  it('TC11: should open confirmation dialog when deactivating a wallet', async () => {
    const wallet = { walletId: 5, walletName: 'Ví ngân hàng', balance: 200000, walletType: 'BANK_ACCOUNT', isActive: true };
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of([wallet])),
      createWallet: vi.fn(),
      updateWallet: vi.fn(),
      updateWalletStatus: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[aria-label="Ngừng sử dụng Ví ngân hàng"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Ngừng sử dụng ví?');
    expect(fixture.nativeElement.textContent).toContain('Ví vẫn xuất hiện trong danh sách');
  });

  it('TC12: should open the edit form with the selected wallet values', async () => {
    const wallet = { walletId: 6, walletName: 'Ví thẻ phụ', balance: 100000, walletType: 'BANK_ACCOUNT', isActive: true };
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of([wallet])),
      createWallet: vi.fn(),
      updateWallet: vi.fn(),
      updateWalletStatus: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[aria-label="Chỉnh sửa Ví thẻ phụ"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Chỉnh sửa thông tin ví');
    expect((fixture.nativeElement.querySelector('.wallet-edit-form [formControlName="walletName"]') as HTMLInputElement).value)
      .toBe('Ví thẻ phụ');
    expect((fixture.nativeElement.querySelector('.wallet-edit-form [formControlName="walletType"]') as HTMLSelectElement).value)
      .toBe('BANK_ACCOUNT');
  });

  it('TC13: should dismiss the status dialog without calling the API', async () => {
    const wallet = { walletId: 7, walletName: 'Ví test', balance: 100000, walletType: 'CASH', isActive: true };
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of([wallet])),
      createWallet: vi.fn(),
      updateWallet: vi.fn(),
      updateWalletStatus: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[aria-label="Ngừng sử dụng Ví test"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.wallet-dialog-close') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.wallet-action-dialog')).toBeNull();
    expect(walletService.updateWalletStatus).not.toHaveBeenCalled();
  });

  it('TC14: should deactivate a wallet and refresh the list', async () => {
    const wallet = { walletId: 8, walletName: 'Ví cần ngừng', balance: 100000, walletType: 'CASH', isActive: true };
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of([wallet])),
      createWallet: vi.fn(),
      updateWallet: vi.fn(),
      updateWalletStatus: vi.fn().mockReturnValue(of({ ...wallet, isActive: false })),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[aria-label="Ngừng sử dụng Ví cần ngừng"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.wallet-dialog-confirm') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(walletService.updateWalletStatus).toHaveBeenCalledWith(8, false);
    expect(walletService.getWallets).toHaveBeenCalledTimes(2);
  });

  it('TC15: should keep the confirmation dialog open when the status update fails', async () => {
    const wallet = { walletId: 9, walletName: 'Ví lỗi', balance: 50000, walletType: 'CASH', isActive: true };
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of([wallet])),
      createWallet: vi.fn(),
      updateWallet: vi.fn(),
      updateWalletStatus: vi.fn().mockReturnValue(
        throwError(() => new Error('Không thể cập nhật trạng thái ví')),
      ),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[aria-label="Ngừng sử dụng Ví lỗi"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.wallet-dialog-confirm') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Không thể cập nhật trạng thái ví');
    expect(fixture.nativeElement.querySelector('.wallet-action-dialog')).not.toBeNull();
  });

  it('TC16: should reactivate an inactive wallet', async () => {
    const wallet = { walletId: 10, walletName: 'Ví đã ngừng', balance: 50000, walletType: 'CASH', isActive: false };
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of([wallet])),
      createWallet: vi.fn(),
      updateWallet: vi.fn(),
      updateWalletStatus: vi.fn().mockReturnValue(of({ ...wallet, isActive: true })),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[aria-label="Kích hoạt Ví đã ngừng"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.wallet-dialog-confirm') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(walletService.updateWalletStatus).toHaveBeenCalledWith(10, true);
    expect(walletService.getWallets).toHaveBeenCalledTimes(2);
  });

  it('TC17: should submit wallet edits and refresh the list', async () => {
    const wallet = { walletId: 11, walletName: 'Ví cũ', balance: 70000, walletType: 'CASH', isActive: true };
    const walletService = {
      getWallets: vi.fn().mockReturnValue(of([wallet])),
      createWallet: vi.fn(),
      updateWallet: vi.fn().mockReturnValue(of({ ...wallet, walletName: 'Ví mới' })),
      updateWalletStatus: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [WalletList],
      providers: [
        provideRouter([]),
        { provide: WalletService, useValue: walletService },
        { provide: TransactionService, useValue: { transferBetweenWallets: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(WalletList);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[aria-label="Chỉnh sửa Ví cũ"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    fixture.componentInstance['walletEditForm'].setValue({
      walletName: 'Ví mới',
      walletType: 'MOMO',
    });
    (fixture.nativeElement.querySelector('.wallet-edit-form button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(walletService.updateWallet).toHaveBeenCalledWith(11, {
      walletName: 'Ví mới',
      walletType: 'MOMO',
    });
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
      'Cập nhật thông tin ví thành công.',
    );
    expect(walletService.getWallets).toHaveBeenCalledTimes(2);
  });
});
