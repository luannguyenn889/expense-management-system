import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { BudgetUsage } from '../models/budget.model';
import { BudgetAlertStateService } from './budget-alert-state.service';
import { BudgetService } from './budget.service';

describe('BudgetAlertStateService', () => {
  const sampleAlerts: BudgetUsage[] = [
    {
      budgetId: 1,
      categoryId: 2,
      budgetAmount: 2000000,
      actualExpense: 2200000,
      remainingAmount: -200000,
      usagePercentage: 110,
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

  it('should refresh alerts and compute exceeded and near-limit counts', () => {
    const budgetService = {
      getBudgetAlerts: vi.fn().mockReturnValue(of(sampleAlerts)),
    };

    TestBed.configureTestingModule({
      providers: [{ provide: BudgetService, useValue: budgetService }],
    });

    const state = TestBed.inject(BudgetAlertStateService);
    state.refreshAlerts();

    expect(state.alertCount()).toBe(2);
    expect(state.exceededCount()).toBe(1);
    expect(state.nearLimitCount()).toBe(1);

    state.clearAlerts();
    expect(state.alertCount()).toBe(0);
  });

  it('should reset alerts gracefully to empty when API fails', () => {
    const budgetService = {
      getBudgetAlerts: vi.fn().mockReturnValue(throwError(() => new Error('Network error'))),
    };

    TestBed.configureTestingModule({
      providers: [{ provide: BudgetService, useValue: budgetService }],
    });

    const state = TestBed.inject(BudgetAlertStateService);
    state.refreshAlerts();

    expect(state.alerts()).toEqual([]);
    expect(state.isLoading()).toBe(false);
  });
});
