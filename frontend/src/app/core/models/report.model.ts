import { FinancialCategorySummary, FinancialSummary } from './chat.model';

export type ReportPeriodType = 'MONTH' | 'QUARTER' | 'YEAR';

export type DashboardPeriodPreset =
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'THIS_QUARTER'
  | 'THIS_YEAR'
  | 'CUSTOM';

export type { FinancialCategorySummary, FinancialSummary };

export interface IncomeExpenseComparison {
  userId: number;
  walletId: number | null;
  currentFromDate: string;
  currentToDate: string;
  previousFromDate: string;
  previousToDate: string;
  currentIncome: number;
  currentExpense: number;
  currentNet: number;
  previousIncome: number;
  previousExpense: number;
  previousNet: number;
  incomeDifference: number;
  expenseDifference: number;
  netDifference: number;
  incomeChangePercentage: number;
  expenseChangePercentage: number;
  netChangePercentage: number;
}

export interface CashflowPoint {
  label: string;
  fromDate: string;
  toDate: string;
  income: number;
  expense: number;
  net: number;
}
