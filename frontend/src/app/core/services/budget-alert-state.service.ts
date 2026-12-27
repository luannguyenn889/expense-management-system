import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, finalize, of } from 'rxjs';
import { BudgetUsage } from '../models/budget.model';
import { BudgetService } from './budget.service';

@Injectable({ providedIn: 'root' })
export class BudgetAlertStateService {
  private readonly budgetService = inject(BudgetService);

  readonly alerts = signal<BudgetUsage[]>([]);
  readonly isLoading = signal(false);

  readonly alertCount = computed(() => this.alerts().length);
  readonly exceededCount = computed(
    () => this.alerts().filter((item) => item.warningStatus === 'EXCEEDED').length,
  );
  readonly nearLimitCount = computed(
    () => this.alerts().filter((item) => item.warningStatus === 'NEAR_LIMIT').length,
  );

  refreshAlerts(): void {
    this.isLoading.set(true);
    this.budgetService
      .getBudgetAlerts()
      .pipe(
        catchError(() => of([] as BudgetUsage[])),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe((items) => {
        this.alerts.set(items ?? []);
      });
  }

  clearAlerts(): void {
    this.alerts.set([]);
  }
}
