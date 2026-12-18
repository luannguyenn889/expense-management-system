import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { Category } from '../../../core/models/category.model';
import { FinancialCategorySummary } from '../../../core/models/report.model';
import { CategoryExpenseChart } from './category-expense-chart';

describe('CategoryExpenseChart', () => {
  const sampleStats: FinancialCategorySummary[] = [
    {
      categoryId: 1,
      categoryName: 'Ăn uống',
      categoryType: 'EXPENSE',
      totalAmount: 3000000,
      percentage: 75,
      transactionCount: 6,
    },
    {
      categoryId: 2,
      categoryName: 'Di chuyển',
      categoryType: 'EXPENSE',
      totalAmount: 1000000,
      percentage: 25,
      transactionCount: 2,
    },
  ];

  const allCategories: Category[] = [
    { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 2, userId: null, categoryName: 'Di chuyển', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 3, userId: 1, categoryName: 'Giải trí', categoryType: 'EXPENSE', isActive: true },
  ];

  it('should render donut slices, total expense center, and highlight hovered slice', async () => {
    await TestBed.configureTestingModule({
      imports: [CategoryExpenseChart],
    }).compileComponents();

    const fixture = TestBed.createComponent(CategoryExpenseChart);
    fixture.componentRef.setInput('stats', sampleStats);
    fixture.componentRef.setInput('allExpenseCategories', allCategories);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('.donut-slice').length).toBe(2);
    expect(element.querySelector('.donut-center')?.textContent).toContain('4.000.000');

    const firstSlice = element.querySelector('.donut-slice') as SVGCircleElement;
    firstSlice.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();

    expect(element.querySelector('.donut-center')?.textContent).toContain('Ăn uống');
    expect(element.querySelector('.donut-center')?.textContent).toContain('75%');
  });

  it('should switch to bar view and expand zero-spend categories list', async () => {
    await TestBed.configureTestingModule({
      imports: [CategoryExpenseChart],
    }).compileComponents();

    const fixture = TestBed.createComponent(CategoryExpenseChart);
    fixture.componentRef.setInput('stats', sampleStats);
    fixture.componentRef.setInput('allExpenseCategories', allCategories);
    fixture.detectChanges();

    const modeButtons = fixture.nativeElement.querySelectorAll(
      '.mode-btn',
    ) as NodeListOf<HTMLButtonElement>;
    modeButtons[1].click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.donut-svg')).toBeNull();
    expect(fixture.nativeElement.querySelector('.cat-legend-full')).not.toBeNull();

    const zeroToggle = fixture.nativeElement.querySelector(
      '.zero-toggle-btn',
    ) as HTMLButtonElement;
    expect(zeroToggle.textContent).toContain('(1)');
    zeroToggle.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.zero-list')?.textContent).toContain('Giải trí');
    expect(fixture.nativeElement.querySelector('.zero-list')?.textContent).toContain('0 đ (0%)');
  });

  it('should show empty state and emit retry on error', async () => {
    await TestBed.configureTestingModule({
      imports: [CategoryExpenseChart],
    }).compileComponents();

    const fixture = TestBed.createComponent(CategoryExpenseChart);
    const retrySpy = vi.fn();
    fixture.componentInstance.retry.subscribe(retrySpy);

    fixture.componentRef.setInput('stats', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.cat-empty')).not.toBeNull();

    fixture.componentRef.setInput('errorMessage', 'Lỗi tải thống kê danh mục');
    fixture.detectChanges();
    const retryBtn = fixture.nativeElement.querySelector('.cat-error button') as HTMLButtonElement;
    retryBtn.click();

    expect(retrySpy).toHaveBeenCalledOnce();
  });
});
