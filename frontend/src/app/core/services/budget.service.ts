import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import {
  Budget,
  BudgetCreateRequest,
  BudgetStatusUpdateRequest,
  BudgetUpdateRequest,
  BudgetUsage,
} from '../models/budget.model';
import { unwrapApiResponse } from '../utils/api-response.util';

@Injectable({ providedIn: 'root' })
export class BudgetService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getBudgetUsages(): Observable<BudgetUsage[]> {
    return this.http
      .get<ApiResponse<BudgetUsage[]>>(`${this.apiUrl}/budgets`)
      .pipe(map(unwrapApiResponse));
  }

  getBudgetUsageById(budgetId: number): Observable<BudgetUsage> {
    return this.http
      .get<ApiResponse<BudgetUsage>>(`${this.apiUrl}/budgets/${budgetId}/usage`)
      .pipe(map(unwrapApiResponse));
  }

  getBudgetAlerts(): Observable<BudgetUsage[]> {
    return this.http
      .get<ApiResponse<BudgetUsage[]>>(`${this.apiUrl}/budgets/alerts`)
      .pipe(map(unwrapApiResponse));
  }

  createBudget(request: BudgetCreateRequest): Observable<Budget> {
    return this.http
      .post<ApiResponse<Budget>>(`${this.apiUrl}/budgets`, request)
      .pipe(map(unwrapApiResponse));
  }

  updateBudget(budgetId: number, request: BudgetUpdateRequest): Observable<Budget> {
    return this.http
      .put<ApiResponse<Budget>>(`${this.apiUrl}/budgets/${budgetId}`, request)
      .pipe(map(unwrapApiResponse));
  }

  updateBudgetStatus(budgetId: number, isActive: boolean): Observable<Budget> {
    const payload: BudgetStatusUpdateRequest = { isActive };
    return this.http
      .patch<ApiResponse<Budget>>(`${this.apiUrl}/budgets/${budgetId}`, payload)
      .pipe(map(unwrapApiResponse));
  }

  deleteBudget(budgetId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/budgets/${budgetId}`);
  }
}
