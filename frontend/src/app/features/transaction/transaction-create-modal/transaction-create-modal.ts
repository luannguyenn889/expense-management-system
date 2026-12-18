import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Category } from '../../../core/models/category.model';
import { Transaction } from '../../../core/models/transaction.model';
import { Wallet } from '../../../core/models/wallet.model';
import { TransactionService } from '../../../core/services/transaction.service';
import { getErrorMessage } from '../../../core/utils/error-message.util';
import { CurrencyVndPipe } from '../../../shared/pipes/currency-vnd.pipe';

const MAX_AMOUNT = 9_999_999_999_999;

@Component({
  selector: 'app-transaction-create-modal',
  imports: [ReactiveFormsModule, CurrencyVndPipe, RouterLink],
  templateUrl: './transaction-create-modal.html',
  styleUrl: './transaction-create-modal.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscapeKey()',
  },
})
export class TransactionCreateModal implements OnInit {
  private readonly transactionService = inject(TransactionService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly wallets = input.required<Wallet[]>();
  readonly categories = input.required<Category[]>();
  readonly created = output<Transaction>();
  readonly closed = output<void>();

  protected readonly quickAmounts = [50_000, 100_000, 200_000, 500_000];
  protected readonly selectedType = signal<'EXPENSE' | 'INCOME'>('EXPENSE');
  protected readonly selectedWalletId = signal<number | null>(null);
  protected readonly enteredAmount = signal(0);
  protected readonly isSubmitting = signal(false);
  protected readonly submitError = signal('');

  protected readonly activeWallets = computed(() =>
    this.wallets().filter((wallet) => wallet.isActive !== false),
  );

  protected readonly filteredCategories = computed(() =>
    this.categories().filter(
      (category) =>
        category.isActive !== false && category.categoryType === this.selectedType(),
    ),
  );

  protected readonly selectedWallet = computed(() => {
    const walletId = this.selectedWalletId();
    if (walletId === null) return null;
    return this.activeWallets().find((wallet) => wallet.walletId === walletId) ?? null;
  });

  protected readonly projectedBalance = computed(() => {
    const wallet = this.selectedWallet();
    if (!wallet) return null;
    const amount = this.enteredAmount();
    return this.selectedType() === 'EXPENSE'
      ? wallet.balance - amount
      : wallet.balance + amount;
  });

  protected readonly isInsufficientBalance = computed(() => {
    const wallet = this.selectedWallet();
    const amount = this.enteredAmount();
    return this.selectedType() === 'EXPENSE' && wallet !== null && amount > wallet.balance;
  });

  protected readonly createForm = this.formBuilder.group({
    transactionType: this.formBuilder.nonNullable.control<'EXPENSE' | 'INCOME'>('EXPENSE'),
    walletId: this.formBuilder.control<number | null>(null, Validators.required),
    categoryId: this.formBuilder.control<number | null>(null, Validators.required),
    amount: this.formBuilder.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(MAX_AMOUNT),
    ]),
    transactionDate: this.formBuilder.nonNullable.control(this.getCurrentDateTimeLocal()),
    note: this.formBuilder.nonNullable.control('', Validators.maxLength(500)),
  });

  ngOnInit(): void {
    const defaultWalletId = this.activeWallets()[0]?.walletId ?? null;
    const defaultCategoryId = this.filteredCategories()[0]?.categoryId ?? null;

    this.createForm.patchValue({
      transactionType: 'EXPENSE',
      walletId: defaultWalletId,
      categoryId: defaultCategoryId,
      transactionDate: this.getCurrentDateTimeLocal(),
    });
    this.selectedWalletId.set(defaultWalletId);

    this.createForm.controls.walletId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((walletId) => this.selectedWalletId.set(walletId));

    this.createForm.controls.amount.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((amount) =>
        this.enteredAmount.set(typeof amount === 'number' && amount > 0 ? amount : 0),
      );
  }

  protected selectType(type: 'EXPENSE' | 'INCOME'): void {
    if (this.selectedType() === type) return;
    this.selectedType.set(type);
    this.submitError.set('');

    const nextCategories = this.categories().filter(
      (category) => category.isActive !== false && category.categoryType === type,
    );
    this.createForm.patchValue({
      transactionType: type,
      categoryId: nextCategories[0]?.categoryId ?? null,
    });
  }

  protected applyQuickAmount(amount: number): void {
    this.createForm.controls.amount.setValue(amount);
    this.createForm.controls.amount.markAsDirty();
    this.createForm.controls.amount.markAsTouched();
  }

  protected onEscapeKey(): void {
    this.onClose();
  }

  protected onClose(): void {
    if (!this.isSubmitting()) {
      this.closed.emit();
    }
  }

  protected onSubmit(): void {
    this.submitError.set('');

    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }

    if (this.isInsufficientBalance()) {
      this.submitError.set('Số dư ví hiện tại không đủ để thực hiện giao dịch chi tiêu.');
      return;
    }

    const raw = this.createForm.getRawValue();
    if (raw.walletId === null || raw.categoryId === null || raw.amount === null) return;

    this.isSubmitting.set(true);
    this.transactionService
      .createTransaction({
        walletId: raw.walletId,
        categoryId: raw.categoryId,
        transactionType: raw.transactionType,
        amount: raw.amount,
        transactionDate: raw.transactionDate ? `${raw.transactionDate}:00` : undefined,
        note: raw.note.trim() || undefined,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (createdTx) => this.created.emit(createdTx),
        error: (error: unknown) =>
          this.submitError.set(
            getErrorMessage(error, 'Không thể tạo giao dịch. Vui lòng kiểm tra lại thông tin.'),
          ),
      });
  }

  private getCurrentDateTimeLocal(): string {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }
}
