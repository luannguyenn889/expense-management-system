import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BudgetUsage } from '../../../core/models/budget.model';

@Component({
  selector: 'app-budget-alert-banner',
  imports: [RouterLink],
  templateUrl: './budget-alert-banner.html',
  styleUrl: './budget-alert-banner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BudgetAlertBanner {
  readonly alerts = input.required<BudgetUsage[]>();
  readonly categoryNames = input<Record<number, string>>({});
  readonly showManageLink = input(true);

  protected readonly exceededCount = computed(
    () => this.alerts().filter((item) => item.warningStatus === 'EXCEEDED').length,
  );
  protected readonly nearLimitCount = computed(
    () => this.alerts().filter((item) => item.warningStatus === 'NEAR_LIMIT').length,
  );
  protected readonly hasExceeded = computed(() => this.exceededCount() > 0);

  protected resolveCategoryName(item: BudgetUsage): string {
    if (item.categoryName) {
      return item.categoryName;
    }
    return this.categoryNames()[item.categoryId] || `Danh mục #${item.categoryId}`;
  }
}
