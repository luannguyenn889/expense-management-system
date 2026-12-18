import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { BudgetUsage } from '../../../core/models/budget.model';
import { BudgetProgressCard } from './budget-progress-card';

describe('BudgetProgressCard', () => {
  const createUsage = (overrides?: Partial<BudgetUsage>): BudgetUsage => ({
    budgetId: 1,
    categoryId: 2,
    categoryName: 'Ăn uống',
    budgetAmount: 2000000,
    actualExpense: 1000000,
    remainingAmount: 1000000,
    usagePercentage: 50,
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    isActive: true,
    warningStatus: 'NORMAL',
    warningMessage: 'Bình thường',
    warningThreshold: 80,
    ...overrides,
  });

  it('should render NORMAL status at 50% with green progress bar', async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetProgressCard],
    }).compileComponents();

    const fixture = TestBed.createComponent(BudgetProgressCard);
    fixture.componentRef.setInput('budget', createUsage());
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.status-normal')?.textContent).toContain('An toàn');
    expect(element.querySelector('.fill-normal')).not.toBeNull();
    expect(element.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('50');
    expect(element.textContent).toContain('Còn lại');
  });

  it('should render NEAR_LIMIT status at 80% warning threshold', async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetProgressCard],
    }).compileComponents();

    const fixture = TestBed.createComponent(BudgetProgressCard);
    fixture.componentRef.setInput(
      'budget',
      createUsage({
        actualExpense: 1600000,
        remainingAmount: 400000,
        usagePercentage: 80,
        warningStatus: 'NEAR_LIMIT',
      }),
    );
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.status-warning')?.textContent).toContain('Gần hạn mức');
    expect(element.querySelector('.fill-warning')).not.toBeNull();
    expect(element.textContent).toContain('80%');
  });

  it('should render EXCEEDED status at 125%, cap bar width at 100%, and display overage amount', async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetProgressCard],
    }).compileComponents();

    const fixture = TestBed.createComponent(BudgetProgressCard);
    fixture.componentRef.setInput(
      'budget',
      createUsage({
        actualExpense: 2500000,
        remainingAmount: -500000,
        usagePercentage: 125,
        warningStatus: 'EXCEEDED',
      }),
    );
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.status-exceeded')?.textContent).toContain('Vượt hạn mức');
    const fill = element.querySelector('.fill-exceeded') as HTMLElement;
    expect(fill.style.width).toBe('100%');
    expect(element.textContent).toContain('125%');
    expect(element.textContent).toContain('Đã vượt');
    expect(element.textContent).toContain('500.000');
  });

  it('should hide action buttons in compact mode and emit events in full mode', async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetProgressCard],
    }).compileComponents();

    const fixture = TestBed.createComponent(BudgetProgressCard);
    fixture.componentRef.setInput('budget', createUsage());
    fixture.componentRef.setInput('compact', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.progress-actions')).toBeNull();

    fixture.componentRef.setInput('compact', false);
    fixture.detectChanges();

    const editSpy = vi.fn();
    const toggleSpy = vi.fn();
    const removeSpy = vi.fn();
    fixture.componentInstance.edit.subscribe(editSpy);
    fixture.componentInstance.toggleStatus.subscribe(toggleSpy);
    fixture.componentInstance.remove.subscribe(removeSpy);

    const buttons = fixture.nativeElement.querySelectorAll(
      '.action-btn',
    ) as NodeListOf<HTMLButtonElement>;
    buttons[0].click();
    buttons[1].click();
    buttons[2].click();

    expect(editSpy).toHaveBeenCalledOnce();
    expect(toggleSpy).toHaveBeenCalledOnce();
    expect(removeSpy).toHaveBeenCalledOnce();
  });
});
