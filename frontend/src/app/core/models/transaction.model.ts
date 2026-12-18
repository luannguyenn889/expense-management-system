export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';

export interface Transaction {
  transactionId: number;
  walletId: number;
  walletName: string | null;
  destinationWalletId: number | null;
  destinationWalletName: string | null;
  categoryId: number | null;
  categoryName: string | null;
  transactionType: TransactionType;
  amount: number;
  transactionDate: string;
  note: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface WalletTransferRequest {
  sourceWalletId: number;
  destinationWalletId: number;
  amount: number;
  transactionDate?: string;
  note?: string;
}

export interface WalletTransferResponse {
  transaction: Transaction;
  sourceWalletId: number;
  sourceWalletName: string;
  sourceWalletBalance: number;
  destinationWalletId: number;
  destinationWalletName: string;
  destinationWalletBalance: number;
}

export interface WalletDepositRequest {
  walletId: number;
  amount: number;
  categoryId?: number | null;
  transactionDate?: string;
  note?: string;
}

export interface TransactionCreateRequest {
  walletId: number;
  categoryId: number;
  transactionType: 'INCOME' | 'EXPENSE';
  amount: number;
  transactionDate?: string;
  note?: string;
}

export interface TransactionUpdateRequest {
  amount: number;
  categoryId?: number | null;
  transactionDate?: string;
  note?: string;
}

export interface TransactionFilter {
  walletId?: number | null;
  categoryId?: number | null;
  transactionType?: TransactionType | '';
  fromDate?: string;
  toDate?: string;
  keyword?: string;
  page?: number;
  size?: number;
}

export interface TransactionPageResponse {
  items: Transaction[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
