import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { WalletTransferResponse } from '../../../core/models/transaction.model';
import { Wallet } from '../../../core/models/wallet.model';
import { TransactionService } from '../../../core/services/transaction.service';
import { getErrorMessage } from '../../../core/utils/error-message.util';
import { CurrencyVndPipe } from '../../../shared/pipes/currency-vnd.pipe';

const MAX_TRANSFER_AMOUNT = 9_999_999_999_999;

@Component({
  selector: 'app-wallet-transfer-form',
  imports: [ReactiveFormsModule, CurrencyVndPipe],
  templateUrl: './wallet-transfer-form.html',
  styleUrl: './wallet-transfer-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WalletTransferForm {
  private readonly formBuilder = inject(FormBuilder);
  private readonly transactionService = inject(TransactionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly wallets = input.required<Wallet[]>();
  readonly transferCompleted = output<WalletTransferResponse>();

  protected readonly activeWallets = computed(() =>
    this.wallets().filter((wallet) => wallet.isActive !== false),
  );
  protected readonly isSubmitting = signal(false);
  protected readonly showConfirmDialog = signal(false);
  protected readonly amountDisplay = signal('');
  protected readonly validationError = signal('');
  protected readonly feedback = signal<{ type: 'success' | 'error'; message: string } | null>(null);
  protected readonly selectedSourceWalletId = signal<number | null>(null);

  protected readonly selectedSourceWallet = computed(() => {
    const sourceId = this.selectedSourceWalletId();
    if (sourceId === null) return null;
    return this.activeWallets().find((wallet) => wallet.walletId === sourceId) ?? null;
  });

  protected readonly destinationOptions = computed(() => {
    const sourceId = this.selectedSourceWalletId();
    return this.activeWallets().filter((wallet) => wallet.walletId !== sourceId);
  });

  protected readonly transferForm = this.formBuilder.group({
    sourceWalletId: this.formBuilder.control<number | null>(null, Validators.required),
    destinationWalletId: this.formBuilder.control<number | null>(null, Validators.required),
    amount: this.formBuilder.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(MAX_TRANSFER_AMOUNT),
    ]),
    note: this.formBuilder.nonNullable.control('', Validators.maxLength(500)),
  });

  constructor() {
    this.transferForm.controls.sourceWalletId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((sourceId) => {
        this.selectedSourceWalletId.set(sourceId);
        this.validationError.set('');

        if (sourceId !== null && this.transferForm.controls.destinationWalletId.value === sourceId) {
          this.transferForm.controls.destinationWalletId.setValue(null);
        }
      });
  }

  protected onAmountInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const digitsOnly = inputEl.value.replace(/\D/g, '');
    if (!digitsOnly) {
      this.amountDisplay.set('');
      inputEl.value = '';
      this.transferForm.controls.amount.setValue(null);
      return;
    }

    const numericValue = Number(digitsOnly);
    const formatted = numericValue.toLocaleString('vi-VN');
    this.amountDisplay.set(formatted);
    inputEl.value = formatted;
    this.transferForm.controls.amount.setValue(numericValue);
    this.validationError.set('');
  }

  protected requestConfirmation(): void {
    this.feedback.set(null);
    this.validationError.set('');

    if (this.transferForm.invalid) {
      this.transferForm.markAllAsTouched();
      return;
    }

    const { sourceWalletId, destinationWalletId, amount } = this.transferForm.getRawValue();
    if (sourceWalletId === null || destinationWalletId === null || amount === null) {
      return;
    }

    if (sourceWalletId === destinationWalletId) {
      this.validationError.set('Ví nguồn và ví đích không được trùng nhau.');
      return;
    }

    const sourceWallet = this.activeWallets().find((w) => w.walletId === sourceWalletId);
    if (sourceWallet && amount > sourceWallet.balance) {
      this.validationError.set('Số tiền chuyển không được vượt quá số dư ví nguồn.');
      return;
    }

    this.showConfirmDialog.set(true);
  }

  protected cancelConfirmation(): void {
    if (!this.isSubmitting()) {
      this.showConfirmDialog.set(false);
    }
  }

  protected getWalletName(walletId: number | null): string {
    if (walletId === null) return '';
    return this.activeWallets().find((w) => w.walletId === walletId)?.walletName ?? '';
  }

  protected confirmTransfer(): void {
    const { sourceWalletId, destinationWalletId, amount, note } = this.transferForm.getRawValue();
    if (sourceWalletId === null || destinationWalletId === null || amount === null) {
      return;
    }

    this.isSubmitting.set(true);
    this.feedback.set(null);

    this.transactionService
      .transferBetweenWallets({
        sourceWalletId,
        destinationWalletId,
        amount,
        note: note.trim() || undefined,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (response) => {
          this.showConfirmDialog.set(false);
          this.transferForm.reset({
            sourceWalletId: null,
            destinationWalletId: null,
            amount: null,
            note: '',
          });
          this.selectedSourceWalletId.set(null);
          this.amountDisplay.set('');
          this.feedback.set({
            type: 'success',
            message: `Đã chuyển ${response.transaction.amount.toLocaleString('vi-VN')} đ từ "${response.sourceWalletName}" sang "${response.destinationWalletName}".`,
          });
          this.transferCompleted.emit(response);
        },
        error: (error: unknown) => {
          this.showConfirmDialog.set(false);
          this.feedback.set({
            type: 'error',
            message: getErrorMessage(error, 'Chuyển tiền thất bại. Vui lòng thử lại.'),
          });
        },
      });
  }
}
