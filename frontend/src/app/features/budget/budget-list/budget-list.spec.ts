import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { BudgetUsage } from '../../../core/models/budget.model';
import { Category } from '../../../core/models/category.model';
import { BudgetService } from '../../../core/services/budget.service';
import { CategoryService } from '../../../core/services/category.service';
import { BudgetList } from './budget-list';

describe('BudgetList', () => {
  const sampleCategories: Category[] = [
    { categoryId: 2, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 5, userId: 1, categoryName: 'Mua sắm', categoryType: 'EXPENSE', isActive: true },
  ];

  const sampleUsages: BudgetUsage[] = [
    {
      budgetId: 1,
      categoryId: 2,
      budgetAmount: 3000000,
      actualExpense: 1200000,
      remainingAmount: 1800000,
      usagePercentage: 40,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      isActive: true,
      warningStatus: 'NORMAL',
      warningMessage: 'Bình thường',
      warningThreshold: 80,
    },
    {
      budgetId: 2,
      categoryId: 5,
      budgetAmount: 2000000,
      actualExpense: 0,
      remainingAmount: 2000000,
      usagePercentage: 0,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      isActive: false,
      warningStatus: 'NORMAL',
      warningMessage: 'Bình thường',
      warningThreshold: 80,
    },
  ];

  it('should render budgets mapped with category names and filter by status or keyword', async () => {
    const budgetService = {
      getBudgetUsages: vi.fn().mockReturnValue(of(sampleUsages)),
      getBudgetAlerts: vi.fn().mockReturnValue(of([])),
      updateBudgetStatus: vi.fn().mockReturnValue(of({})),
      deleteBudget: vi.fn().mockReturnValue(of(void 0)),
    };
    const categoryService = {
      getCategories: vi.fn().mockReturnValue(of(sampleCategories)),
    };

    await TestBed.configureTestingModule({
      imports: [BudgetList],
      providers: [
        provideRouter([]),
        { provide: BudgetService, useValue: budgetService },
        { provide: CategoryService, useValue: categoryService },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(BudgetList);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.progress-card').length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('Ăn uống');
    expect(fixture.nativeElement.textContent).toContain('Mua sắm');

    const statusBtns = fixture.nativeElement.querySelectorAll(
      '.status-pill',
    ) as NodeListOf<HTMLButtonElement>;
    statusBtns[1].click(); // ACTIVE
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.progress-card').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Ăn uống');

    statusBtns[0].click(); // ALL
    fixture.detectChanges();

    const searchInput = fixture.nativeElement.querySelector(
      '.search-box input',
    ) as HTMLInputElement;
    searchInput.value = 'mua';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.progress-card').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Mua sắm');
  });

  it('should toggle status and delete budget after confirmation', async () => {
    const budgetService = {
      getBudgetUsages: vi.fn().mockReturnValue(of([{ ...sampleUsages[0], usagePercentage: 85, warningStatus: 'NEAR_LIMIT' }])),
      getBudgetAlerts: vi.fn().mockReturnValue(of([])),
      updateBudgetStatus: vi.fn().mockReturnValue(of({ ...sampleUsages[0], isActive: false })),
      deleteBudget: vi.fn().mockReturnValue(of(void 0)),
    };
    const categoryService = {
      getCategories: vi.fn().mockReturnValue(of(sampleCategories)),
    };

    await TestBed.configureTestingModule({
      imports: [BudgetList],
      providers: [
        provideRouter([]),
        { provide: BudgetService, useValue: budgetService },
        { provide: CategoryService, useValue: categoryService },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(BudgetList);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.alert-banner')).not.toBeNull();

    const actionBtns = fixture.nativeElement.querySelectorAll(
      '.action-btn',
    ) as NodeListOf<HTMLButtonElement>;
    actionBtns[1].click(); // Ngừng
    fixture.detectChanges();

    expect(budgetService.updateBudgetStatus).toHaveBeenCalledWith(1, false);

    actionBtns[2].click(); // Xóa -> mở dialog
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.confirm-dialog')).not.toBeNull();

    (fixture.nativeElement.querySelector('.btn-delete') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(budgetService.deleteBudget).toHaveBeenCalledWith(1);
    expect(fixture.nativeElement.textContent).toContain('không ảnh hưởng lịch sử giao dịch');
  });
});
