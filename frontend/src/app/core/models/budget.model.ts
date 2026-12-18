export type BudgetWarningStatus = 'NORMAL' | 'NEAR_LIMIT' | 'EXCEEDED';

export interface Budget {
  budgetId: number;
  userId: number;
  categoryId: number;
  budgetAmount: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface BudgetUsage {
  budgetId: number;
  categoryId: number;
  categoryName?: string;
  budgetAmount: number;
  actualExpense: number;
  remainingAmount: number;
  usagePercentage: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  warningStatus: BudgetWarningStatus;
  warningMessage: string;
  warningThreshold: number;
}

export interface BudgetCreateRequest {
  categoryId: number;
  budgetAmount: number;
  startDate: string;
  endDate: string;
}

export interface BudgetUpdateRequest {
  categoryId: number;
  budgetAmount: number;
  startDate: string;
  endDate: string;
}

export interface BudgetStatusUpdateRequest {
  isActive: boolean;
}
