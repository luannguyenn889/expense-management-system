import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Category } from '../../../core/models/category.model';
import { FinancialCategorySummary } from '../../../core/models/report.model';
import { CurrencyVndPipe } from '../../../shared/pipes/currency-vnd.pipe';

interface DonutSegment {
  index: number;
  categoryId: number | null;
  categoryName: string;
  totalAmount: number;
  percentage: number;
  transactionCount: number;
  color: string;
  dashArray: string;
  dashOffset: number;
}

const CHART_PALETTE = [
  '#2864e8',
  '#6d28d9',
  '#0891b2',
  '#16a34a',
  '#d97706',
  '#e11d48',
  '#4f46e5',
  '#0d9488',
];

@Component({
  selector: 'app-category-expense-chart',
  imports: [CurrencyVndPipe],
  templateUrl: './category-expense-chart.html',
  styleUrl: './category-expense-chart.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryExpenseChart {
  readonly stats = input.required<FinancialCategorySummary[]>();
  readonly allExpenseCategories = input<Category[]>([]);
  readonly isLoading = input(false);
  readonly errorMessage = input('');
  readonly periodLabel = input('');

  readonly retry = output<void>();

  protected readonly viewMode = signal<'donut' | 'bar'>('donut');
  protected readonly activeIndex = signal<number | null>(null);
  protected readonly showZeroCategories = signal(false);

  private readonly radius = 66;
  private readonly circumference = 2 * Math.PI * this.radius;

  protected readonly spentStats = computed(() =>
    this.stats()
      .filter((item) => (item.totalAmount ?? 0) > 0)
      .slice()
      .sort((a, b) => b.totalAmount - a.totalAmount),
  );

  protected readonly totalExpense = computed(() =>
    this.spentStats().reduce((sum, item) => sum + item.totalAmount, 0),
  );

  protected readonly segments = computed<DonutSegment[]>(() => {
    const items = this.spentStats();
    const total = this.totalExpense();
    if (items.length === 0 || total <= 0) {
      return [];
    }

    let accumulatedOffset = 0;
    return items.map((item, index) => {
      const ratio = item.totalAmount / total;
      const percentage =
        item.percentage != null && item.percentage > 0
          ? Number(item.percentage.toFixed(1))
          : Number((ratio * 100).toFixed(1));
      const segmentLength = ratio * this.circumference;
      const dashArray = `${segmentLength.toFixed(2)} ${(this.circumference - segmentLength).toFixed(2)}`;
      const dashOffset = -accumulatedOffset;
      accumulatedOffset += segmentLength;

      return {
        index,
        categoryId: item.categoryId,
        categoryName: item.categoryName || 'Không phân loại',
        totalAmount: item.totalAmount,
        percentage,
        transactionCount: item.transactionCount,
        color: CHART_PALETTE[index % CHART_PALETTE.length],
        dashArray,
        dashOffset,
      };
    });
  });

  protected readonly zeroSpendCategories = computed<Category[]>(() => {
    const spentIds = new Set(
      this.spentStats()
        .map((item) => item.categoryId)
        .filter((id): id is number => id != null),
    );
    const spentNames = new Set(
      this.spentStats().map((item) => item.categoryName.trim().toLowerCase()),
    );

    return this.allExpenseCategories().filter(
      (cat) =>
        cat.categoryType === 'EXPENSE' &&
        cat.isActive !== false &&
        !spentIds.has(cat.categoryId) &&
        !spentNames.has(cat.categoryName.trim().toLowerCase()),
    );
  });

  protected readonly activeSegment = computed<DonutSegment | null>(() => {
    const idx = this.activeIndex();
    const list = this.segments();
    if (idx == null || idx < 0 || idx >= list.length) {
      return null;
    }
    return list[idx];
  });

  protected onSetViewMode(mode: 'donut' | 'bar'): void {
    this.viewMode.set(mode);
  }

  protected onActivateSegment(index: number): void {
    this.activeIndex.set(index);
  }

  protected onClearActiveSegment(): void {
    this.activeIndex.set(null);
  }

  protected onToggleZeroCategories(): void {
    this.showZeroCategories.update((open) => !open);
  }
}
