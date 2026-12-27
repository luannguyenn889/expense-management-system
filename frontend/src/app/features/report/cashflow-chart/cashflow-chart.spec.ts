import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { CashflowPoint, IncomeExpenseComparison } from '../../../core/models/report.model';
import { CashflowChart } from './cashflow-chart';

describe('CashflowChart', () => {
  const samplePoints: CashflowPoint[] = [
    {
      label: 'T11/26',
      fromDate: '2026-11-01T00:00:00',
      toDate: '2026-11-30T23:59:59',
      income: 12000000,
      expense: 5000000,
      net: 7000000,
    },
    {
      label: 'T12/26',
      fromDate: '2026-12-01T00:00:00',
      toDate: '2026-12-31T23:59:59',
      income: 15000000,
      expense: 4500000,
      net: 10500000,
    },
  ];

  const sampleComparison: IncomeExpenseComparison = {
    userId: 1,
    walletId: null,
    currentFromDate: '2026-12-01T00:00:00',
    currentToDate: '2026-12-31T23:59:59',
    previousFromDate: '2026-11-01T00:00:00',
    previousToDate: '2026-11-30T23:59:59',
    currentIncome: 15000000,
    currentExpense: 4500000,
    currentNet: 10500000,
    previousIncome: 12000000,
    previousExpense: 5000000,
    previousNet: 7000000,
    incomeDifference: 3000000,
    expenseDifference: -500000,
    netDifference: 3500000,
    incomeChangePercentage: 25,
    expenseChangePercentage: -10,
    netChangePercentage: 50,
  };

  it('should render bar chart, comparison strip, and show tooltip on hover', async () => {
    await TestBed.configureTestingModule({
      imports: [CashflowChart],
    }).compileComponents();

    const fixture = TestBed.createComponent(CashflowChart);
    fixture.componentRef.setInput('points', samplePoints);
    fixture.componentRef.setInput('comparison', sampleComparison);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('.bar-income').length).toBe(2);
    expect(element.querySelectorAll('.bar-expense').length).toBe(2);
    expect(element.textContent).toContain('+25.0%');

    const firstGroup = element.querySelector('.bar-group') as SVGGElement;
    firstGroup.dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();

    const tooltip = element.querySelector('.chart-tooltip') as HTMLElement;
    expect(tooltip).not.toBeNull();
    expect(tooltip.textContent).toContain('T11/26');
    expect(tooltip.textContent).toContain('12.000.000');
  });

  it('should switch to line chart mode and toggle data table', async () => {
    await TestBed.configureTestingModule({
      imports: [CashflowChart],
    }).compileComponents();

    const fixture = TestBed.createComponent(CashflowChart);
    fixture.componentRef.setInput('points', samplePoints);
    fixture.detectChanges();

    const modeButtons = fixture.nativeElement.querySelectorAll(
      '.mode-btn',
    ) as NodeListOf<HTMLButtonElement>;
    modeButtons[1].click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.line-income')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.line-expense')).not.toBeNull();

    const tableToggle = fixture.nativeElement.querySelector(
      '.table-toggle-btn',
    ) as HTMLButtonElement;
    tableToggle.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.chart-data-table')).not.toBeNull();
  });

  it('should show empty state when all income and expense values are zero', async () => {
    await TestBed.configureTestingModule({
      imports: [CashflowChart],
    }).compileComponents();

    const fixture = TestBed.createComponent(CashflowChart);
    fixture.componentRef.setInput('points', [
      { ...samplePoints[0], income: 0, expense: 0, net: 0 },
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.chart-empty')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Chưa có dữ liệu thu chi');
  });

  it('should emit retry when clicking retry button in error state', async () => {
    await TestBed.configureTestingModule({
      imports: [CashflowChart],
    }).compileComponents();

    const fixture = TestBed.createComponent(CashflowChart);
    const retrySpy = vi.fn();
    fixture.componentInstance.retry.subscribe(retrySpy);
    fixture.componentRef.setInput('points', []);
    fixture.componentRef.setInput('errorMessage', 'Không tải được dữ liệu biểu đồ');
    fixture.detectChanges();

    const retryButton = fixture.nativeElement.querySelector('.chart-error button') as HTMLButtonElement;
    retryButton.click();

    expect(retrySpy).toHaveBeenCalledOnce();
  });
});
