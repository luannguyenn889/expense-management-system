import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import {
  CashflowPoint,
  FinancialCategorySummary,
  FinancialSummary,
  IncomeExpenseComparison,
  ReportPeriodType,
} from '../models/report.model';
import { unwrapApiResponse } from '../utils/api-response.util';

export interface SummaryQueryParams {
  walletId?: number | null;
  fromDate?: string;
  toDate?: string;
}

export interface PeriodStatsQueryParams {
  walletId?: number | null;
  period: ReportPeriodType;
  year?: number;
  month?: number;
  quarter?: number;
}

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getFinancialSummary(query?: SummaryQueryParams): Observable<FinancialSummary> {
    let params = new HttpParams();
    if (query?.walletId != null) {
      params = params.set('walletId', String(query.walletId));
    }
    if (query?.fromDate) {
      params = params.set('fromDate', query.fromDate);
    }
    if (query?.toDate) {
      params = params.set('toDate', query.toDate);
    }

    return this.http
      .get<ApiResponse<FinancialSummary>>(`${this.apiUrl}/transactions/summary`, { params })
      .pipe(map(unwrapApiResponse));
  }

  getCategoryStats(query: PeriodStatsQueryParams): Observable<FinancialCategorySummary[]> {
    const params = this.buildPeriodParams(query);
    return this.http
      .get<ApiResponse<FinancialCategorySummary[]>>(`${this.apiUrl}/transactions/category-stats`, {
        params,
      })
      .pipe(map(unwrapApiResponse));
  }

  getIncomeExpenseComparison(query: PeriodStatsQueryParams): Observable<IncomeExpenseComparison> {
    const params = this.buildPeriodParams(query);
    return this.http
      .get<ApiResponse<IncomeExpenseComparison>>(`${this.apiUrl}/transactions/comparison`, {
        params,
      })
      .pipe(map(unwrapApiResponse));
  }

  getMonthlyCashflowTrend(
    monthsCount = 6,
    walletId?: number | null,
    anchorDate: Date = new Date(),
  ): Observable<CashflowPoint[]> {
    const count = Math.max(1, Math.min(12, monthsCount));
    const slots: Array<{ label: string; fromDate: string; toDate: string }> = [];

    for (let offset = count - 1; offset >= 0; offset -= 1) {
      const target = new Date(anchorDate.getFullYear(), anchorDate.getMonth() - offset, 1);
      const start = new Date(target.getFullYear(), target.getMonth(), 1, 0, 0, 0);
      const end = new Date(target.getFullYear(), target.getMonth() + 1, 0, 23, 59, 59);
      slots.push({
        label: `T${target.getMonth() + 1}/${String(target.getFullYear()).slice(-2)}`,
        fromDate: this.toLocalIsoDateTime(start),
        toDate: this.toLocalIsoDateTime(end),
      });
    }

    if (slots.length === 0) {
      return of([]);
    }

    return forkJoin(
      slots.map((slot) =>
        this.getFinancialSummary({
          walletId,
          fromDate: slot.fromDate,
          toDate: slot.toDate,
        }).pipe(
          map((summary) => ({
            label: slot.label,
            fromDate: slot.fromDate,
            toDate: slot.toDate,
            income: summary.totalIncome ?? 0,
            expense: summary.totalExpense ?? 0,
            net: summary.netBalance ?? (summary.totalIncome ?? 0) - (summary.totalExpense ?? 0),
          })),
        ),
      ),
    );
  }

  private buildPeriodParams(query: PeriodStatsQueryParams): HttpParams {
    let params = new HttpParams().set('period', query.period);
    if (query.walletId != null) {
      params = params.set('walletId', String(query.walletId));
    }
    if (query.year != null) {
      params = params.set('year', String(query.year));
    }
    if (query.month != null) {
      params = params.set('month', String(query.month));
    }
    if (query.quarter != null) {
      params = params.set('quarter', String(query.quarter));
    }
    return params;
  }

  private toLocalIsoDateTime(date: Date): string {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }
}
