import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((module) => module.Login),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./features/auth/register/register').then((module) => module.Register),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/app-shell/app-shell').then((module) => module.AppShell),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard').then((module) => module.Dashboard),
      },
      {
        path: 'wallets',
        loadComponent: () =>
          import('./features/wallet/wallet-list/wallet-list').then((module) => module.WalletList),
      },
      {
        path: 'transactions',
        loadComponent: () =>
          import('./features/transaction/transaction-history/transaction-history').then(
            (module) => module.TransactionHistory,
          ),
      },
      {
        path: 'categories',
        loadComponent: () =>
          import('./features/category/category-list/category-list').then(
            (module) => module.CategoryList,
          ),
      },
      {
        path: 'assistant',
        loadComponent: () =>
          import('./features/chat/ai-chatbot/ai-chatbot').then((module) => module.AiChatbot),
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./features/report/report-overview/report-overview').then(
            (module) => module.ReportOverview,
          ),
      },
      {
        path: 'budgets',
        loadComponent: () =>
          import('./features/budget/budget-list/budget-list').then((module) => module.BudgetList),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./features/profile/profile').then((module) => module.Profile),
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: '**', redirectTo: 'login' },
];
