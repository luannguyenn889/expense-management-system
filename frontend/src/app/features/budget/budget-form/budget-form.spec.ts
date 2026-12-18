import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Category } from '../../../core/models/category.model';
import { BudgetService } from '../../../core/services/budget.service';
import { BudgetForm } from './budget-form';

describe('BudgetForm', () => {
  const categories: Category[] = [
    { categoryId: 2, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 3, userId: 1, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
  ];

  it('should filter only EXPENSE categories and create budget on valid submit', async () => {
    const budgetService = {
      createBudget: vi.fn().mockReturnValue(
        of({
          budgetId: 10,
          userId: 1,
          categoryId: 2,
          budgetAmount: 2000000,
          startDate: '2026-12-01',
          endDate: '2026-12-31',
          isActive: true,
        }),
      ),
      updateBudget: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [BudgetForm],
      providers: [{ provide: BudgetService, useValue: budgetService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(BudgetForm);
    const savedSpy = vi.fn();
    fixture.componentInstance.saved.subscribe(savedSpy);
    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();

    const options = fixture.nativeElement.querySelectorAll('select option');
    expect(options.length).toBe(1);
    expect(options[0].textContent).toContain('Ăn uống');

    const presetButtons = fixture.nativeElement.querySelectorAll(
      '.preset-chip',
    ) as NodeListOf<HTMLButtonElement>;
    presetButtons[2].click(); // 2.000.000 đ
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit'),
    );
    fixture.detectChanges();

    expect(budgetService.createBudget).toHaveBeenCalledOnce();
    expect(budgetService.createBudget.mock.calls[0][0].budgetAmount).toBe(2000000);
    expect(savedSpy).toHaveBeenCalledOnce();
  });

  it('should validate invalid date range and display backend conflict error', async () => {
    const budgetService = {
      createBudget: vi.fn().mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { code: 409, message: 'Ngân sách bị trùng khoảng thời gian' },
            }),
        ),
      ),
      updateBudget: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [BudgetForm],
      providers: [{ provide: BudgetService, useValue: budgetService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(BudgetForm);
    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();

    const dateInputs = fixture.nativeElement.querySelectorAll(
      'input[type="date"]',
    ) as NodeListOf<HTMLInputElement>;
    dateInputs[0].value = '2026-12-20';
    dateInputs[0].dispatchEvent(new Event('input'));
    dateInputs[1].value = '2026-12-05';
    dateInputs[1].dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit'),
    );
    fixture.detectChanges();

    expect(budgetService.createBudget).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Ngày kết thúc phải bằng hoặc sau ngày bắt đầu');

    dateInputs[1].value = '2026-12-31';
    dateInputs[1].dispatchEvent(new Event('input'));
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit'),
    );
    fixture.detectChanges();

    expect(budgetService.createBudget).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.textContent).toContain('Ngân sách bị trùng khoảng thời gian');
  });
});
