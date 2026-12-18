import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';
import { Budget, BudgetUsage } from '../../../core/models/budget.model';
import { Category } from '../../../core/models/category.model';
import { BudgetService } from '../../../core/services/budget.service';
import { getErrorMessage } from '../../../core/utils/error-message.util';
import { CurrencyVndPipe } from '../../../shared/pipes/currency-vnd.pipe';

const MAX_BUDGET_AMOUNT = 9_999_999_999_999.99;

function dateRangeValidator(group: AbstractControl): ValidationErrors | null {
  const start = group.get('startDate')?.value as string | null;
  const end = group.get('endDate')?.value as string | null;
  if (start && end && end < start) {
    return { invalidDateRange: true };
  }
  return null;
}

@Component({
  selector: 'app-budget-form',
  imports: [ReactiveFormsModule, CurrencyVndPipe],
  templateUrl: './budget-form.html',
  styleUrl: './budget-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onRequestClose()',
  },
})
export class BudgetForm {
  private readonly fb = inject(FormBuilder);
  private readonly budgetService = inject(BudgetService);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = input.required<Category[]>();
  readonly editingBudget = input<BudgetUsage | null>(null);

  readonly saved = output<Budget>();
  readonly cancelled = output<void>();

  protected readonly amountPresets = [500_000, 1_000_000, 2_000_000, 5_000_000];
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly showDiscardConfirm = signal(false);

  protected readonly expenseCategories = computed(() =>
    this.categories().filter(
      (cat) => cat.categoryType === 'EXPENSE' && cat.isActive !== false,
    ),
  );

  protected readonly isEditMode = computed(() => this.editingBudget() !== null);

  protected readonly form = this.fb.nonNullable.group(
    {
      categoryId: [0, [Validators.required, Validators.min(1)]],
      budgetAmount: [
        1_000_000,
        [Validators.required, Validators.min(1), Validators.max(MAX_BUDGET_AMOUNT)],
      ],
      startDate: [this.getDefaultStartDate(), [Validators.required]],
      endDate: [this.getDefaultEndDate(), [Validators.required]],
    },
    { validators: dateRangeValidator },
  );

  constructor() {
    effect(() => {
      const target = this.editingBudget();
      const cats = this.expenseCategories();
      this.errorMessage.set('');
      this.showDiscardConfirm.set(false);

      if (target) {
        this.form.reset({
          categoryId: target.categoryId,
          budgetAmount: target.budgetAmount,
          startDate: target.startDate,
          endDate: target.endDate,
        });
      } else {
        this.form.reset({
          categoryId: cats[0]?.categoryId ?? 0,
          budgetAmount: 1_000_000,
          startDate: this.getDefaultStartDate(),
          endDate: this.getDefaultEndDate(),
        });
      }
      this.form.markAsPristine();
    });
  }

  protected onApplyPreset(amount: number): void {
    this.form.controls.budgetAmount.setValue(amount);
    this.form.controls.budgetAmount.markAsDirty();
  }

  protected onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }

    const raw = this.form.getRawValue();
    const payload = {
      categoryId: Number(raw.categoryId),
      budgetAmount: Number(raw.budgetAmount),
      startDate: raw.startDate,
      endDate: raw.endDate,
    };

    this.errorMessage.set('');
    this.isSubmitting.set(true);

    const target = this.editingBudget();
    const request$ = target
      ? this.budgetService.updateBudget(target.budgetId, payload)
      : this.budgetService.createBudget(payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (budget) => {
          this.form.markAsPristine();
          this.saved.emit(budget);
        },
        error: (error: unknown) =>
          this.errorMessage.set(
            getErrorMessage(error, 'Không thể lưu ngân sách. Vui lòng kiểm tra thông tin và thử lại.'),
          ),
      });
  }

  protected onRequestClose(): void {
    if (this.isSubmitting()) {
      return;
    }
    if (this.form.dirty && !this.showDiscardConfirm()) {
      this.showDiscardConfirm.set(true);
      return;
    }
    this.cancelled.emit();
  }

  protected onConfirmDiscard(): void {
    this.showDiscardConfirm.set(false);
    this.cancelled.emit();
  }

  protected onKeepEditing(): void {
    this.showDiscardConfirm.set(false);
  }

  private getDefaultStartDate(): string {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
  }

  private getDefaultEndDate(): string {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`;
  }
}
