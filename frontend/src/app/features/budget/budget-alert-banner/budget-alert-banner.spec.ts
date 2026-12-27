import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { BudgetUsage } from '../../../core/models/budget.model';
import { BudgetAlertBanner } from './budget-alert-banner';

describe('BudgetAlertBanner', () => {
  const sampleAlerts: BudgetUsage[] = [
    {
      budgetId: 1,
      categoryId: 2,
      budgetAmount: 2000000,
      actualExpense: 2300000,
      remainingAmount: -300000,
      usagePercentage: 115,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      isActive: true,
      warningStatus: 'EXCEEDED',
      warningMessage: 'Vượt hạn mức',
      warningThreshold: 100,
    },
    {
      budgetId: 2,
      categoryId: 3,
      categoryName: 'Di chuyển',
      budgetAmount: 1000000,
      actualExpense: 850000,
      remainingAmount: 150000,
      usagePercentage: 85,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      isActive: true,
      warningStatus: 'NEAR_LIMIT',
      warningMessage: 'Gần hạn mức',
      warningThreshold: 80,
    },
  ];

  it('should render nothing when alerts list is empty', async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetAlertBanner],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(BudgetAlertBanner);
    fixture.componentRef.setInput('alerts', []);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.alert-banner')).toBeNull();
  });

  it('should display exceeded and near-limit counts and resolve category names', async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetAlertBanner],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(BudgetAlertBanner);
    fixture.componentRef.setInput('alerts', sampleAlerts);
    fixture.componentRef.setInput('categoryNames', { 2: 'Ăn uống' });
    fixture.detectChanges();

    const banner = fixture.nativeElement.querySelector('.alert-banner') as HTMLElement;
    expect(banner).not.toBeNull();
    expect(banner.getAttribute('role')).toBe('alert');
    expect(banner.textContent).toContain('1 ngân sách vượt hạn mức và 1 ngân sách gần');
    expect(banner.textContent).toContain('Ăn uống (115%)');
    expect(banner.textContent).toContain('Di chuyển (85%)');
  });
});
