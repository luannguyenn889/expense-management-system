import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { BudgetUsage } from '../../../core/models/budget.model';
import { CurrencyVndPipe } from '../../../shared/pipes/currency-vnd.pipe';

@Component({
  selector: 'app-budget-progress-card',
  imports: [CurrencyVndPipe],
  templateUrl: './budget-progress-card.html',
  styleUrl: './budget-progress-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BudgetProgressCard {
  readonly budget = input.required<BudgetUsage>();
  readonly compact = input(false);
  readonly disabled = input(false);

  readonly edit = output<BudgetUsage>();
  readonly toggleStatus = output<BudgetUsage>();
  readonly remove = output<BudgetUsage>();

  protected readonly clampedPercentage = computed(() => {
    const pct = this.budget().usagePercentage ?? 0;
    return Math.max(0, Math.min(100, pct));
  });

  protected readonly displayPercentage = computed(() => {
    const pct = this.budget().usagePercentage ?? 0;
    return Number(pct.toFixed(1));
  });

  protected readonly statusInfo = computed(() => {
    const status = this.budget().warningStatus;
    if (status === 'EXCEEDED') {
      return {
        tone: 'exceeded',
        icon: 'error',
        label: 'Vượt hạn mức',
      };
    }
    if (status === 'NEAR_LIMIT') {
      return {
        tone: 'warning',
        icon: 'warning',
        label: 'Gần hạn mức',
      };
    }
    return {
      tone: 'normal',
      icon: 'check_circle',
      label: 'An toàn',
    };
  });

  protected readonly isOverBudget = computed(() => this.budget().remainingAmount < 0);
  protected readonly absoluteRemaining = computed(() => Math.abs(this.budget().remainingAmount));

  protected formatPeriod(startDate: string, endDate: string): string {
    return `${this.formatShortDate(startDate)} – ${this.formatShortDate(endDate)}`;
  }

  private formatShortDate(isoDate: string): string {
    const parts = isoDate.split('-');
    if (parts.length !== 3) {
      return isoDate;
    }
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
}
