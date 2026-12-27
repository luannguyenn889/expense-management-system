import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { CashflowPoint, IncomeExpenseComparison } from '../../../core/models/report.model';
import { CurrencyVndPipe } from '../../../shared/pipes/currency-vnd.pipe';

interface ChartBarGeometry {
  index: number;
  label: string;
  income: number;
  expense: number;
  net: number;
  groupX: number;
  groupWidth: number;
  centerX: number;
  incomeBarX: number;
  incomeBarY: number;
  incomeBarHeight: number;
  expenseBarX: number;
  expenseBarY: number;
  expenseBarHeight: number;
  barWidth: number;
}

interface YTick {
  value: number;
  y: number;
  label: string;
}

@Component({
  selector: 'app-cashflow-chart',
  imports: [CurrencyVndPipe],
  templateUrl: './cashflow-chart.html',
  styleUrl: './cashflow-chart.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CashflowChart {
  readonly points = input.required<CashflowPoint[]>();
  readonly comparison = input<IncomeExpenseComparison | null>(null);
  readonly isLoading = input(false);
  readonly errorMessage = input('');
  readonly periodLabel = input('');

  readonly retry = output<void>();

  protected readonly chartType = signal<'bar' | 'line'>('bar');
  protected readonly activeIndex = signal<number | null>(null);
  protected readonly showDataTable = signal(false);

  private readonly svgWidth = 680;
  private readonly svgHeight = 270;
  private readonly padLeft = 64;
  private readonly padRight = 24;
  private readonly padTop = 22;
  private readonly padBottom = 42;

  protected readonly plotWidth = this.svgWidth - this.padLeft - this.padRight;
  protected readonly plotHeight = this.svgHeight - this.padTop - this.padBottom;
  protected readonly baselineY = this.padTop + this.plotHeight;

  protected readonly hasAnyData = computed(() =>
    this.points().some((point) => point.income > 0 || point.expense > 0),
  );

  protected readonly maxChartValue = computed(() => {
    const maxRaw = this.points().reduce(
      (max, point) => Math.max(max, point.income, point.expense),
      0,
    );
    if (maxRaw <= 0) {
      return 1_000_000;
    }
    const magnitude = Math.pow(10, Math.floor(Math.log10(maxRaw)));
    const normalized = maxRaw / magnitude;
    let niceStep = 1;
    if (normalized > 5) {
      niceStep = 10;
    } else if (normalized > 2) {
      niceStep = 5;
    } else if (normalized > 1) {
      niceStep = 2;
    }
    return niceStep * magnitude;
  });

  protected readonly yTicks = computed<YTick[]>(() => {
    const maxVal = this.maxChartValue();
    const steps = 4;
    const ticks: YTick[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const value = (maxVal / steps) * i;
      const y = this.baselineY - (value / maxVal) * this.plotHeight;
      ticks.push({
        value,
        y,
        label: this.formatCompactAxis(value),
      });
    }
    return ticks;
  });

  protected readonly bars = computed<ChartBarGeometry[]>(() => {
    const items = this.points();
    if (items.length === 0) {
      return [];
    }
    const maxVal = this.maxChartValue();
    const groupWidth = this.plotWidth / items.length;
    const barWidth = Math.max(10, Math.min(24, groupWidth * 0.28));
    const barGap = Math.max(4, Math.min(8, groupWidth * 0.08));

    return items.map((point, index) => {
      const groupX = this.padLeft + index * groupWidth;
      const centerX = groupX + groupWidth / 2;
      const incomeHeight = Math.max(0, (point.income / maxVal) * this.plotHeight);
      const expenseHeight = Math.max(0, (point.expense / maxVal) * this.plotHeight);
      const totalPairWidth = barWidth * 2 + barGap;
      const pairStartX = centerX - totalPairWidth / 2;

      return {
        index,
        label: point.label,
        income: point.income,
        expense: point.expense,
        net: point.net,
        groupX,
        groupWidth,
        centerX,
        incomeBarX: pairStartX,
        incomeBarY: this.baselineY - incomeHeight,
        incomeBarHeight: incomeHeight,
        expenseBarX: pairStartX + barWidth + barGap,
        expenseBarY: this.baselineY - expenseHeight,
        expenseBarHeight: expenseHeight,
        barWidth,
      };
    });
  });

  protected readonly incomePolylinePoints = computed(() =>
    this.bars()
      .map((bar) => `${bar.centerX},${bar.incomeBarY}`)
      .join(' '),
  );

  protected readonly expensePolylinePoints = computed(() =>
    this.bars()
      .map((bar) => `${bar.centerX},${bar.expenseBarY}`)
      .join(' '),
  );

  protected readonly activePoint = computed<ChartBarGeometry | null>(() => {
    const idx = this.activeIndex();
    const list = this.bars();
    if (idx == null || idx < 0 || idx >= list.length) {
      return null;
    }
    return list[idx];
  });

  protected readonly tooltipLeftPercent = computed(() => {
    const current = this.activePoint();
    if (!current) {
      return 50;
    }
    const raw = (current.centerX / this.svgWidth) * 100;
    return Math.max(16, Math.min(84, raw));
  });

  protected onSetChartType(type: 'bar' | 'line'): void {
    this.chartType.set(type);
  }

  protected onActivatePoint(index: number): void {
    this.activeIndex.set(index);
  }

  protected onClearActivePoint(): void {
    this.activeIndex.set(null);
  }

  protected onToggleDataTable(): void {
    this.showDataTable.update((open) => !open);
  }

  protected formatChangePercent(value: number | null | undefined): string {
    if (value == null || Number.isNaN(value)) {
      return '0%';
    }
    const prefix = value > 0 ? '+' : '';
    return `${prefix}${value.toFixed(1)}%`;
  }

  private formatCompactAxis(value: number): string {
    if (value === 0) {
      return '0';
    }
    if (value >= 1_000_000_000) {
      const num = value / 1_000_000_000;
      return `${Number.isInteger(num) ? num : num.toFixed(1)} tỷ`;
    }
    if (value >= 1_000_000) {
      const num = value / 1_000_000;
      return `${Number.isInteger(num) ? num : num.toFixed(1)} tr`;
    }
    if (value >= 1_000) {
      return `${Math.round(value / 1_000)}k`;
    }
    return String(Math.round(value));
  }
}
