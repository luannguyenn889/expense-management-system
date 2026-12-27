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
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { BudgetUsage } from '../../../core/models/budget.model';
import { Category } from '../../../core/models/category.model';
import { BudgetAlertStateService } from '../../../core/services/budget-alert-state.service';
import { BudgetService } from '../../../core/services/budget.service';
import { CategoryService } from '../../../core/services/category.service';
import { getErrorMessage } from '../../../core/utils/error-message.util';
import { CurrencyVndPipe } from '../../../shared/pipes/currency-vnd.pipe';
import { BudgetAlertBanner } from '../budget-alert-banner/budget-alert-banner';
import { BudgetForm } from '../budget-form/budget-form';
import { BudgetProgressCard } from '../budget-progress-card/budget-progress-card';

@Component({
  selector: 'app-budget-list',
  imports: [CurrencyVndPipe, BudgetForm, BudgetProgressCard, BudgetAlertBanner],
  templateUrl: './budget-list.html',
  styleUrl: './budget-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BudgetList implements OnInit {
  private readonly budgetService = inject(BudgetService);
  private readonly categoryService = inject(CategoryService);
  private readonly budgetAlertState = inject(BudgetAlertStateService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly budgets = signal<BudgetUsage[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly actionSuccessMessage = signal('');

  protected readonly statusFilter = signal<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  protected readonly searchKeyword = signal('');

  protected readonly isFormOpen = signal(false);
  protected readonly editingBudget = signal<BudgetUsage | null>(null);
  protected readonly deletingBudget = signal<BudgetUsage | null>(null);
  protected readonly isProcessingAction = signal(false);

  protected readonly categoryNameMap = computed(() => {
    const map = new Map<number, string>();
    for (const cat of this.categories()) {
      map.set(cat.categoryId, cat.categoryName);
    }
    return map;
  });

  protected readonly enrichedBudgets = computed<BudgetUsage[]>(() => {
    const names = this.categoryNameMap();
    return this.budgets().map((item) => ({
      ...item,
      categoryName: item.categoryName || names.get(item.categoryId) || `Danh mục #${item.categoryId}`,
    }));
  });

  protected readonly filteredBudgets = computed(() => {
    const status = this.statusFilter();
    const keyword = this.searchKeyword().trim().toLowerCase();

    return this.enrichedBudgets().filter((item) => {
      if (status === 'ACTIVE' && !item.isActive) {
        return false;
      }
      if (status === 'INACTIVE' && item.isActive) {
        return false;
      }
      if (keyword) {
        return (item.categoryName ?? '').toLowerCase().includes(keyword);
      }
      return true;
    });
  });

  protected readonly totalBudgetAmount = computed(() =>
    this.enrichedBudgets()
      .filter((item) => item.isActive)
      .reduce((sum, item) => sum + item.budgetAmount, 0),
  );

  protected readonly activeAlerts = computed(() =>
    this.enrichedBudgets().filter(
      (item) => item.isActive && item.warningStatus !== 'NORMAL',
    ),
  );

  ngOnInit(): void {
    this.loadData();
  }

  protected loadData(): void {
    this.errorMessage.set('');
    this.isLoading.set(true);

    forkJoin({
      usages: this.budgetService.getBudgetUsages(),
      categories: this.categoryService
        .getCategories('EXPENSE')
        .pipe(catchError(() => of([] as Category[]))),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: ({ usages, categories }) => {
          this.budgets.set(usages ?? []);
          this.categories.set(categories ?? []);
          this.budgetAlertState.refreshAlerts();
        },
        error: (error: unknown) =>
          this.errorMessage.set(
            getErrorMessage(error, 'Không thể tải danh sách ngân sách. Vui lòng thử lại.'),
          ),
      });
  }

  protected onSetStatusFilter(status: 'ALL' | 'ACTIVE' | 'INACTIVE'): void {
    this.statusFilter.set(status);
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    this.searchKeyword.set(input?.value ?? '');
  }

  protected onOpenCreateModal(): void {
    this.actionSuccessMessage.set('');
    this.editingBudget.set(null);
    this.isFormOpen.set(true);
  }

  protected onOpenEditModal(budget: BudgetUsage): void {
    this.actionSuccessMessage.set('');
    this.editingBudget.set(budget);
    this.isFormOpen.set(true);
  }

  protected onFormSaved(): void {
    const wasEdit = this.editingBudget() !== null;
    this.isFormOpen.set(false);
    this.editingBudget.set(null);
    this.actionSuccessMessage.set(
      wasEdit ? 'Đã cập nhật ngân sách thành công.' : 'Đã thiết lập ngân sách mới.',
    );
    this.loadData();
  }

  protected onFormCancelled(): void {
    this.isFormOpen.set(false);
    this.editingBudget.set(null);
  }

  protected onToggleBudgetStatus(budget: BudgetUsage): void {
    if (this.isProcessingAction()) {
      return;
    }
    this.isProcessingAction.set(true);
    this.errorMessage.set('');
    this.actionSuccessMessage.set('');

    this.budgetService
      .updateBudgetStatus(budget.budgetId, !budget.isActive)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isProcessingAction.set(false)),
      )
      .subscribe({
        next: () => {
          this.actionSuccessMessage.set(
            budget.isActive
              ? 'Đã tạm ngưng áp dụng ngân sách.'
              : 'Đã kích hoạt lại ngân sách.',
          );
          this.loadData();
        },
        error: (error: unknown) =>
          this.errorMessage.set(
            getErrorMessage(error, 'Không thể thay đổi trạng thái ngân sách.'),
          ),
      });
  }

  protected onRequestDelete(budget: BudgetUsage): void {
    this.actionSuccessMessage.set('');
    this.deletingBudget.set(budget);
  }

  protected onCancelDelete(): void {
    this.deletingBudget.set(null);
  }

  protected onConfirmDelete(): void {
    const target = this.deletingBudget();
    if (!target || this.isProcessingAction()) {
      return;
    }
    this.isProcessingAction.set(true);
    this.errorMessage.set('');

    this.budgetService
      .deleteBudget(target.budgetId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isProcessingAction.set(false)),
      )
      .subscribe({
        next: () => {
          this.deletingBudget.set(null);
          this.actionSuccessMessage.set('Đã xóa ngân sách mà không ảnh hưởng lịch sử giao dịch.');
          this.loadData();
        },
        error: (error: unknown) => {
          this.deletingBudget.set(null);
          this.errorMessage.set(getErrorMessage(error, 'Không thể xóa ngân sách.'));
        },
      });
  }

  protected formatPeriod(startDate: string, endDate: string): string {
    return `${this.formatShortDate(startDate)} – ${this.formatShortDate(endDate)}`;
  }

  private formatShortDate(isoDate: string): string {
    const parts = isoDate.split('-');
    if (parts.length !== 3) {
      return isoDate;
    }
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
}
