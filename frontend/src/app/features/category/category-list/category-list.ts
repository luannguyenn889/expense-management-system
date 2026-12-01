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
import { Category, CategoryType } from '../../../core/models/category.model';
import { AuthService } from '../../../core/services/auth.service';
import { CategoryService } from '../../../core/services/category.service';
import { getErrorMessage } from '../../../core/utils/error-message.util';

type CategoryFilterTab = 'ALL' | CategoryType;

@Component({
  selector: 'app-category-list',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './category-list.html',
  styleUrl: './category-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryList implements OnInit {
  private readonly categoryService = inject(CategoryService);
  private readonly authService = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly categories = signal<Category[]>([]);
  protected readonly selectedTab = signal<CategoryFilterTab>('ALL');
  protected readonly searchKeyword = signal('');
  protected readonly isLoading = signal(true);
  protected readonly isSubmitting = signal(false);
  protected readonly isActionLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly actionFeedback = signal<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  protected readonly editingCategory = signal<Category | null>(null);
  protected readonly pendingDeleteCategory = signal<Category | null>(null);
  protected readonly isAdmin = computed(() => this.authService.isAdmin());

  protected readonly filteredCategories = computed(() => {
    const tab = this.selectedTab();
    const keyword = this.searchKeyword().trim().toLowerCase();
    return this.categories().filter((category) => {
      if (category.isActive === false) {
        return false;
      }
      if (tab !== 'ALL' && category.categoryType !== tab) {
        return false;
      }
      if (keyword && !category.categoryName.toLowerCase().includes(keyword)) {
        return false;
      }
      return true;
    });
  });

  protected readonly incomeCount = computed(
    () =>
      this.categories().filter(
        (category) => category.isActive !== false && category.categoryType === 'INCOME',
      ).length,
  );

  protected readonly expenseCount = computed(
    () =>
      this.categories().filter(
        (category) => category.isActive !== false && category.categoryType === 'EXPENSE',
      ).length,
  );

  protected readonly createForm = this.formBuilder.nonNullable.group({
    categoryName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    categoryType: this.formBuilder.nonNullable.control<CategoryType>('EXPENSE', Validators.required),
    isShared: this.formBuilder.nonNullable.control(false),
  });

  protected readonly editForm = this.formBuilder.nonNullable.group({
    categoryName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    categoryType: this.formBuilder.nonNullable.control<CategoryType>('EXPENSE', Validators.required),
  });

  ngOnInit(): void {
    this.loadCategories();
  }

  protected loadCategories(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.categoryService
      .getCategories()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (categories) => this.categories.set(categories),
        error: (error: unknown) =>
          this.errorMessage.set(
            getErrorMessage(error, 'Không thể tải danh sách danh mục. Vui lòng thử lại.'),
          ),
      });
  }

  protected selectTab(tab: CategoryFilterTab): void {
    this.selectedTab.set(tab);
  }

  protected onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchKeyword.set(input.value);
  }

  protected canManageCategory(category: Category): boolean {
    return category.userId !== null || this.isAdmin();
  }

  protected onCreateSubmit(): void {
    this.actionFeedback.set(null);
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }

    const raw = this.createForm.getRawValue();
    this.isSubmitting.set(true);

    this.categoryService
      .createCategory({
        categoryName: raw.categoryName.trim(),
        categoryType: raw.categoryType,
        ...(this.isAdmin() && raw.isShared ? { isShared: true } : {}),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (created) => {
          this.createForm.reset({ categoryName: '', categoryType: raw.categoryType, isShared: false });
          this.actionFeedback.set({
            type: 'success',
            message: `Đã tạo danh mục "${created.categoryName}" thành công.`,
          });
          this.loadCategories();
        },
        error: (error: unknown) =>
          this.actionFeedback.set({
            type: 'error',
            message: getErrorMessage(error, 'Không thể tạo danh mục. Vui lòng thử lại.'),
          }),
      });
  }

  protected openEditModal(category: Category): void {
    if (!this.canManageCategory(category)) return;
    this.actionFeedback.set(null);
    this.editingCategory.set(category);
    this.editForm.reset({
      categoryName: category.categoryName,
      categoryType: category.categoryType,
    });
  }

  protected closeEditModal(): void {
    this.editingCategory.set(null);
  }

  protected onEditSubmit(): void {
    const target = this.editingCategory();
    if (!target) return;

    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }

    const raw = this.editForm.getRawValue();
    this.isActionLoading.set(true);

    this.categoryService
      .updateCategory(target.categoryId, {
        categoryName: raw.categoryName.trim(),
        categoryType: raw.categoryType,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isActionLoading.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.editingCategory.set(null);
          this.actionFeedback.set({
            type: 'success',
            message: `Đã cập nhật danh mục "${updated.categoryName}".`,
          });
          this.loadCategories();
        },
        error: (error: unknown) =>
          this.actionFeedback.set({
            type: 'error',
            message: getErrorMessage(error, 'Không thể cập nhật danh mục. Vui lòng thử lại.'),
          }),
      });
  }

  protected openDeleteDialog(category: Category): void {
    if (!this.canManageCategory(category)) return;
    this.actionFeedback.set(null);
    this.pendingDeleteCategory.set(category);
  }

  protected closeDeleteDialog(): void {
    this.pendingDeleteCategory.set(null);
  }

  protected confirmDeleteCategory(): void {
    const target = this.pendingDeleteCategory();
    if (!target) return;

    this.isActionLoading.set(true);
    this.categoryService
      .deleteCategory(target.categoryId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isActionLoading.set(false)),
      )
      .subscribe({
        next: () => {
          this.pendingDeleteCategory.set(null);
          this.actionFeedback.set({
            type: 'success',
            message: `Đã xóa danh mục "${target.categoryName}".`,
          });
          this.loadCategories();
        },
        error: (error: unknown) =>
          this.actionFeedback.set({
            type: 'error',
            message: getErrorMessage(error, 'Không thể xóa danh mục. Danh mục có thể đang được sử dụng.'),
          }),
      });
  }
}
