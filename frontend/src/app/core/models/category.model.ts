export type CategoryType = 'INCOME' | 'EXPENSE';

export interface Category {
  categoryId: number;
  userId: number | null;
  categoryName: string;
  categoryType: CategoryType;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryCreateRequest {
  categoryName: string;
  categoryType: CategoryType;
  isShared?: boolean;
}

export interface CategoryUpdateRequest {
  categoryName: string;
  categoryType?: CategoryType;
}
