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
import { finalize } from 'rxjs';
import { Wallet, WalletType } from '../../../core/models/wallet.model';
import { WalletService } from '../../../core/services/wallet.service';
import { getErrorMessage } from '../../../core/utils/error-message.util';
import { getWalletTypeIcon, getWalletTypeLabel } from '../../../core/utils/wallet-type.util';
import { CurrencyVndPipe } from '../../../shared/pipes/currency-vnd.pipe';
import { WalletCreateForm } from '../wallet-create-form/wallet-create-form';
import { WalletTransferForm } from '../wallet-transfer-form/wallet-transfer-form';

type WalletAction = 'deactivate' | 'activate';

@Component({
  selector: 'app-wallet-list',
  imports: [CurrencyVndPipe, WalletCreateForm, WalletTransferForm, RouterLink, ReactiveFormsModule],
  templateUrl: './wallet-list.html',
  styleUrls: ['./wallet-list.css', './wallet-actions.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WalletList implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly walletService = inject(WalletService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly wallets = signal<Wallet[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly walletActionError = signal('');
  protected readonly walletEditSuccessMessage = signal('');
  protected readonly isWalletActionLoading = signal(false);
  protected readonly pendingWalletAction = signal<{
    wallet: Wallet;
    action: WalletAction;
  } | null>(null);
  protected readonly editingWallet = signal<Wallet | null>(null);
  protected readonly walletEditForm = this.formBuilder.nonNullable.group({
    walletName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    walletType: this.formBuilder.nonNullable.control<WalletType>('CASH', Validators.required),
  });
  protected readonly totalBalance = computed(() =>
    this.wallets()
      .filter((wallet) => wallet.isActive !== false)
      .reduce((total, wallet) => total + wallet.balance, 0),
  );
  protected readonly walletTypeIcon = getWalletTypeIcon;
  protected readonly walletTypeLabel = getWalletTypeLabel;

  ngOnInit(): void {
    this.loadWallets();
  }

  protected loadWallets(): void {
    this.errorMessage.set('');
    this.isLoading.set(true);
    this.walletService
      .getWallets()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (wallets) => this.wallets.set(wallets),
        error: (error: unknown) =>
          this.errorMessage.set(getErrorMessage(error, 'Không thể tải danh sách ví. Vui lòng thử lại.')),
      });
  }

  protected onWalletCreated(): void {
    this.loadWallets();
  }

  protected onTransferCompleted(): void {
    this.loadWallets();
  }

  protected openWalletAction(wallet: Wallet, action: WalletAction): void {
    this.walletActionError.set('');
    this.pendingWalletAction.set({ wallet, action });
  }

  protected openWalletEdit(wallet: Wallet): void {
    this.walletActionError.set('');
    this.walletEditSuccessMessage.set('');
    this.walletEditForm.reset({
      walletName: wallet.walletName,
      walletType: wallet.walletType ?? 'CASH',
    });
    this.editingWallet.set(wallet);
  }

  protected closeWalletEdit(): void {
    if (!this.isWalletActionLoading()) {
      this.editingWallet.set(null);
      this.walletActionError.set('');
    }
  }

  protected saveWalletEdit(): void {
    const wallet = this.editingWallet();
    this.walletActionError.set('');
    if (!wallet) return;
    if (this.walletEditForm.invalid) {
      this.walletEditForm.markAllAsTouched();
      return;
    }

    this.isWalletActionLoading.set(true);
    this.walletService
      .updateWallet(wallet.walletId, {
        ...this.walletEditForm.getRawValue(),
        walletName: this.walletEditForm.controls.walletName.value.trim(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isWalletActionLoading.set(false)),
      )
      .subscribe({
        next: () => {
          this.editingWallet.set(null);
          this.walletEditSuccessMessage.set('Cập nhật thông tin ví thành công.');
          this.loadWallets();
        },
        error: (error: unknown) =>
          this.walletActionError.set(
            getErrorMessage(error, 'Không thể cập nhật ví. Vui lòng thử lại.'),
          ),
      });
  }

  protected closeWalletAction(): void {
    this.pendingWalletAction.set(null);
    this.walletActionError.set('');
  }

  protected confirmWalletAction(): void {
    const pending = this.pendingWalletAction();
    if (!pending) return;

    this.isWalletActionLoading.set(true);
    this.walletActionError.set('');

    this.walletService
      .updateWalletStatus(pending.wallet.walletId, pending.action === 'activate')
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isWalletActionLoading.set(false)),
      )
      .subscribe({
        next: () => {
          this.pendingWalletAction.set(null);
          this.loadWallets();
        },
        error: (error: unknown) =>
          this.walletActionError.set(
            getErrorMessage(error, 'Không thể cập nhật trạng thái ví. Vui lòng thử lại.'),
          ),
      });
  }
}
