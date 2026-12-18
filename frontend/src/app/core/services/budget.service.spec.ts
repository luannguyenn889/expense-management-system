import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { Budget, BudgetUsage } from '../models/budget.model';
import { BudgetService } from './budget.service';

describe('BudgetService', () => {
  let budgetService: BudgetService;
  let httpTesting: HttpTestingController;

  const sampleUsage: BudgetUsage = {
    budgetId: 1,
    categoryId: 3,
    budgetAmount: 3000000,
    actualExpense: 1500000,
    remainingAmount: 1500000,
    usagePercentage: 50,
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    isActive: true,
    warningStatus: 'NORMAL',
    warningMessage: 'Ngân sách đang trong mức sử dụng bình thường',
    warningThreshold: 80,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    budgetService = TestBed.inject(BudgetService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should fetch budget usages and alerts', () => {
    let usages: BudgetUsage[] | undefined;
    budgetService.getBudgetUsages().subscribe((data) => {
      usages = data;
    });
    const listReq = httpTesting.expectOne(`${environment.apiUrl}/budgets`);
    expect(listReq.request.method).toBe('GET');
    listReq.flush({ code: 200, message: 'Success', data: [sampleUsage] });
    expect(usages).toEqual([sampleUsage]);

    let alerts: BudgetUsage[] | undefined;
    budgetService.getBudgetAlerts().subscribe((data) => {
      alerts = data;
    });
    const alertReq = httpTesting.expectOne(`${environment.apiUrl}/budgets/alerts`);
    expect(alertReq.request.method).toBe('GET');
    alertReq.flush({ code: 200, message: 'Success', data: [] });
    expect(alerts).toEqual([]);
  });

  it('should create, update, toggle status, and delete budget', () => {
    const sampleBudget: Budget = {
      budgetId: 5,
      userId: 1,
      categoryId: 3,
      budgetAmount: 4000000,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      isActive: true,
    };

    let created: Budget | undefined;
    budgetService
      .createBudget({
        categoryId: 3,
        budgetAmount: 4000000,
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      })
      .subscribe((data) => {
        created = data;
      });
    const createReq = httpTesting.expectOne(`${environment.apiUrl}/budgets`);
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ code: 201, message: 'Created', data: sampleBudget });
    expect(created?.budgetId).toBe(5);

    let updated: Budget | undefined;
    budgetService
      .updateBudget(5, {
        categoryId: 3,
        budgetAmount: 5000000,
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      })
      .subscribe((data) => {
        updated = data;
      });
    const updateReq = httpTesting.expectOne(`${environment.apiUrl}/budgets/5`);
    expect(updateReq.request.method).toBe('PUT');
    updateReq.flush({
      code: 200,
      message: 'Success',
      data: { ...sampleBudget, budgetAmount: 5000000 },
    });
    expect(updated?.budgetAmount).toBe(5000000);

    let toggled: Budget | undefined;
    budgetService.updateBudgetStatus(5, false).subscribe((data) => {
      toggled = data;
    });
    const patchReq = httpTesting.expectOne(`${environment.apiUrl}/budgets/5`);
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({ isActive: false });
    patchReq.flush({
      code: 200,
      message: 'Success',
      data: { ...sampleBudget, isActive: false },
    });
    expect(toggled?.isActive).toBe(false);

    let deletedCompleted = false;
    budgetService.deleteBudget(5).subscribe(() => {
      deletedCompleted = true;
    });
    const deleteReq = httpTesting.expectOne(`${environment.apiUrl}/budgets/5`);
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null, { status: 204, statusText: 'No Content' });
    expect(deletedCompleted).toBe(true);
  });
});
