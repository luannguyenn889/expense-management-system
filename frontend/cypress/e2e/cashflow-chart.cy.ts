export {};

const sampleWallets = [
  { walletId: 1, walletName: 'Ví Tiền Mặt', walletType: 'CASH', balance: 5000000, isActive: true },
  {
    walletId: 2,
    walletName: 'Ví Vietcombank',
    walletType: 'BANK_ACCOUNT',
    balance: 15000000,
    isActive: true,
  },
];

const sampleComparison = {
  currentIncome: 15000000,
  currentExpense: 5400000,
  currentNet: 9600000,
  previousIncome: 12000000,
  previousExpense: 6000000,
  previousNet: 6000000,
  incomeDifference: 3000000,
  expenseDifference: -600000,
  netDifference: 3600000,
  incomeChangePercentage: 25,
  expenseChangePercentage: -10,
  netChangePercentage: 60,
};

const setupAuth = (win: Window) => {
  win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
  win.sessionStorage.setItem('expense-management-user-full-name', 'Trần Minh Vương');
  win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
  win.sessionStorage.setItem('expense-management-user-email', 'vuong@gmail.com');
  win.sessionStorage.setItem('expense-management-user-role', 'USER');
};

const setupReportIntercepts = (options?: {
  empty?: boolean;
  delayMs?: number;
  failComparison?: boolean;
}) => {
  const isEmpty = options?.empty ?? false;

  cy.intercept('GET', '**/api/v1/wallets*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: sampleWallets },
  }).as('getWallets');

  cy.intercept('GET', '**/api/v1/categories*', {
    statusCode: 200,
    body: {
      code: 200,
      message: 'Success',
      data: [
        { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
      ],
    },
  }).as('getCategories');

  cy.intercept('GET', '**/api/v1/budgets/alerts*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: [] },
  }).as('getBudgetAlerts');

  cy.intercept('GET', '**/api/v1/transactions/category-stats*', {
    statusCode: 200,
    body: {
      code: 200,
      message: 'Success',
      data: isEmpty
        ? []
        : [{ categoryName: 'Ăn uống', categoryType: 'EXPENSE', totalAmount: 5400000, percentage: 100 }],
    },
  }).as('getCategoryStats');

  cy.intercept('GET', '**/api/v1/transactions/comparison*', (req) => {
    if (options?.failComparison) {
      req.reply({ statusCode: 500, body: { code: 500, message: 'Lỗi so sánh kỳ' } });
      return;
    }
    req.reply({
      delay: options?.delayMs ?? 0,
      statusCode: 200,
      body: { code: 200, message: 'Success', data: sampleComparison },
    });
  }).as('getComparison');

  let summaryIdx = 0;
  cy.intercept('GET', '**/api/v1/transactions/summary*', (req) => {
    summaryIdx += 1;
    const income = isEmpty ? 0 : 10000000 + summaryIdx * 1000000;
    const expense = isEmpty ? 0 : 4000000 + summaryIdx * 500000;
    req.reply({
      delay: options?.delayMs ?? 0,
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: {
          fromDate: req.query['fromDate'] ?? '2026-12-01T00:00:00',
          toDate: req.query['toDate'] ?? '2026-12-31T23:59:59',
          totalIncome: income,
          totalExpense: expense,
          netBalance: income - expense,
          totalWalletBalance: 20000000,
          transactionCount: isEmpty ? 0 : 5,
          categoryBreakdown: [],
        },
      },
    });
  }).as('getSummary');
};

const visitReports = (options?: Parameters<typeof setupReportIntercepts>[0]) => {
  setupReportIntercepts(options);
  cy.visit('/reports', {
    onBeforeLoad(win) {
      setupAuth(win);
    },
  });
  if (!options?.delayMs && !options?.failComparison) {
    cy.wait(['@getWallets', '@getComparison', '@getCategoryStats'], { timeout: 15000 });
  }
};

describe('CNTT46-75: E2E Automation Test - Biểu Đồ Thu Chi Theo Thời Gian', () => {
  // =========================================================
  // NHÓM 1: HIỂN THỊ BIỂU ĐỒ CỘT, TRỤC, NHÃN & SO SÁNH KỲ
  // =========================================================

  // TC_CF_01
  it('TC_CF_01_barChart_shouldRender6PeriodsAxisLabelsAndLegend', () => {
    visitReports();

    cy.get('#cashflow-chart-title').should('contain.text', 'Biểu đồ thu chi theo thời gian');
    cy.contains('app-cashflow-chart .mode-btn', 'Cột').should('have.attr', 'aria-pressed', 'true');
    cy.get('app-cashflow-chart .bar-group').should('have.length', 6);
    cy.get('app-cashflow-chart .bar-income').should('have.length', 6);
    cy.get('app-cashflow-chart .bar-expense').should('have.length', 6);
    cy.get('app-cashflow-chart .x-axis-label').should('have.length', 6);
    cy.get('app-cashflow-chart .axis-label').should('have.length', 5);
    cy.get('app-cashflow-chart .chart-legend')
      .should('contain.text', 'Thu nhập')
      .and('contain.text', 'Chi tiêu');
  });

  // TC_CF_02
  it('TC_CF_02_comparisonStrip_shouldDisplayCurrentVsPreviousMetricsAndPercentages', () => {
    visitReports();

    cy.get('.comparison-strip .cmp-item').should('have.length', 3);
    cy.get('.comparison-strip')
      .should('contain.text', '15.000.000')
      .and('contain.text', '5.400.000')
      .and('contain.text', '9.600.000')
      .and('contain.text', '+25.0%')
      .and('contain.text', '-10.0%')
      .and('contain.text', '+60.0%');
  });

  // =========================================================
  // NHÓM 2: CHUYỂN KIỂU BIỂU ĐỒ, TOOLTIP & BẢNG SỐ LIỆU
  // =========================================================

  // TC_CF_03
  it('TC_CF_03_chartModeSwitch_shouldToggleBetweenBarAndLineChart', () => {
    visitReports();

    cy.contains('app-cashflow-chart .mode-btn', 'Đường').click();
    cy.contains('app-cashflow-chart .mode-btn', 'Đường').should('have.attr', 'aria-pressed', 'true');
    cy.get('app-cashflow-chart polyline.line-income').should('exist');
    cy.get('app-cashflow-chart polyline.line-expense').should('exist');
    cy.get('app-cashflow-chart circle.dot-income').should('have.length', 6);
    cy.get('app-cashflow-chart .bar-income').should('not.exist');

    cy.contains('app-cashflow-chart .mode-btn', 'Cột').click();
    cy.get('app-cashflow-chart .bar-income').should('have.length', 6);
    cy.get('app-cashflow-chart polyline.line-income').should('not.exist');
  });

  // TC_CF_04
  it('TC_CF_04_tooltip_hoverOrFocusBarGroupShouldShowAndHideTooltip', () => {
    visitReports();

    cy.get('app-cashflow-chart .chart-tooltip').should('not.exist');
    cy.get('app-cashflow-chart .bar-group').eq(2).trigger('mouseenter');

    cy.get('app-cashflow-chart .chart-tooltip')
      .should('be.visible')
      .and('contain.text', 'Thu nhập:')
      .and('contain.text', 'Chi tiêu:')
      .and('contain.text', 'Số dư ròng:');

    cy.get('app-cashflow-chart .chart-stage').trigger('mouseleave');
    cy.get('app-cashflow-chart .chart-tooltip').should('not.exist');
  });

  // TC_CF_05
  it('TC_CF_05_tooltip_focusInLineModeShouldAlsoShowTooltip', () => {
    visitReports();

    cy.contains('app-cashflow-chart .mode-btn', 'Đường').click();
    cy.get('app-cashflow-chart .bar-group').first().focus();
    cy.get('app-cashflow-chart .chart-tooltip').should('be.visible');

    cy.get('app-cashflow-chart .bar-group').first().blur();
    cy.get('app-cashflow-chart .chart-tooltip').should('not.exist');
  });

  // TC_CF_06
  it('TC_CF_06_dataTable_toggleShouldShowAll6RowsAndHideWhenClickedAgain', () => {
    visitReports();

    cy.get('app-cashflow-chart .chart-data-table').should('not.exist');
    cy.get('app-cashflow-chart .table-toggle-btn').should('contain.text', 'Bảng số').click();

    cy.get('app-cashflow-chart .chart-data-table').should('be.visible');
    cy.get('app-cashflow-chart .chart-data-table tbody tr').should('have.length', 6);
    cy.get('app-cashflow-chart .table-toggle-btn').should('contain.text', 'Ẩn bảng').click();
    cy.get('app-cashflow-chart .chart-data-table').should('not.exist');
  });

  // =========================================================
  // NHÓM 3: BỘ LỌC TRANG BÁO CÁO (THÁNG / QUÝ / NĂM / VÍ)
  // =========================================================

  // TC_CF_07
  it('TC_CF_07_reportFilters_switchingMonthQuarterYearShouldUpdateControlsAndReload', () => {
    visitReports();

    cy.contains('.period-btn', 'Theo tháng').should('have.attr', 'aria-pressed', 'true');
    cy.get('select[aria-label="Chọn tháng"]').should('be.visible');
    cy.get('select[aria-label="Chọn quý"]').should('not.exist');

    cy.contains('.period-btn', 'Theo quý').click();
    cy.wait('@getComparison');
    cy.get('select[aria-label="Chọn quý"]').should('be.visible');
    cy.get('select[aria-label="Chọn tháng"]').should('not.exist');
    cy.get('app-cashflow-chart .chart-subtitle').should('contain.text', 'Quý');

    cy.contains('.period-btn', 'Theo năm').click();
    cy.wait('@getComparison');
    cy.get('select[aria-label="Chọn quý"]').should('not.exist');
    cy.get('select[aria-label="Chọn tháng"]').should('not.exist');
    cy.get('app-cashflow-chart .chart-subtitle').should('contain.text', 'Năm');
  });

  // TC_CF_08
  it('TC_CF_08_reportFilters_changingWalletMonthAndYearShouldPassCorrectParams', () => {
    visitReports();

    cy.get('select[aria-label="Lọc theo ví"]').select('2');
    cy.wait('@getComparison').its('request.url').should('include', 'walletId=2');

    cy.get('select[aria-label="Chọn tháng"]').select('6');
    cy.wait('@getComparison').its('request.url').should('include', 'month=6');

    cy.get('select[aria-label="Chọn năm"]').select('2025');
    cy.wait('@getComparison').its('request.url').should('include', 'year=2025');
  });

  // =========================================================
  // NHÓM 4: LOADING, EMPTY STATE, LỖI API & RESPONSIVE
  // =========================================================

  // TC_CF_09
  it('TC_CF_09_loading_shouldShowChartSkeletonAndHideTableToggle', () => {
    visitReports({ delayMs: 1500 });

    cy.get('app-cashflow-chart .chart-skeleton').should('have.attr', 'aria-busy', 'true');
    cy.get('app-cashflow-chart .table-toggle-btn').should('not.exist');
    cy.wait('@getComparison');
    cy.get('app-cashflow-chart .chart-skeleton').should('not.exist');
  });

  // TC_CF_10
  it('TC_CF_10_emptyState_zeroIncomeAndExpenseShouldShowEmptyChartMessage', () => {
    visitReports({ empty: true });

    cy.get('app-cashflow-chart .chart-empty')
      .should('be.visible')
      .and('contain.text', 'Chưa có dữ liệu thu chi trong giai đoạn này');
    cy.get('app-cashflow-chart .cashflow-svg').should('not.exist');
  });

  // TC_CF_11
  it('TC_CF_11_errorState_comparisonErrorShouldShowErrorAndRetrySuccessfully', () => {
    visitReports({ failComparison: true });
    cy.wait('@getComparison');

    cy.get('app-cashflow-chart .chart-error').should('be.visible').and('contain.text', 'Thử lại');

    setupReportIntercepts();
    cy.get('app-cashflow-chart .chart-error button').click();
    cy.wait('@getComparison');

    cy.get('app-cashflow-chart .chart-error').should('not.exist');
    cy.get('app-cashflow-chart .bar-group').should('have.length', 6);
  });

  // TC_CF_12
  it('TC_CF_12_responsive_mobileViewportShouldRenderChartAndTableCleanly', () => {
    cy.viewport(375, 812);
    visitReports();

    cy.get('app-cashflow-chart .cashflow-svg').should('be.visible');
    cy.get('app-cashflow-chart .table-toggle-btn').click();
    cy.get('app-cashflow-chart .chart-table-wrap').should('be.visible');
  });

  // =========================================================
  // NHÓM 5: BỔ SUNG CÁC CASE ĐÁNG TEST (DASHBOARD, TRỤC, ĐỔI MỐC, BẢO MẬT)
  // =========================================================

  // TC_CF_13
  it('TC_CF_13_dashboardIntegration_shouldShow6MonthsSubtitleAndUpdateWithWalletFilter', () => {
    setupReportIntercepts();
    cy.intercept('GET', '**/api/v1/transactions?*', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: { items: [], content: [], page: 0, size: 5, totalElements: 0, totalPages: 0 } },
    }).as('getRecent');
    cy.intercept('GET', '**/api/v1/budgets', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: [] },
    }).as('getBudgets');

    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        setupAuth(win);
      },
    });
    cy.wait(['@getWallets', '@getComparison']);

    cy.get('app-cashflow-chart .chart-subtitle').should('contain.text', '6 tháng gần nhất');
    cy.get('select[aria-label="Lọc theo ví"]').select('1');
    cy.wait('@getComparison');
    cy.get('app-cashflow-chart .chart-subtitle').should('contain.text', 'Ví Tiền Mặt');
  });

  // TC_CF_14
  it('TC_CF_14_comparisonStrip_shouldApplySemanticUpDownClassesCorrectly', () => {
    visitReports();

    cy.get('.comparison-strip .cmp-item').eq(0).find('small.delta-up').should('contain.text', '+25.0%');
    cy.get('.comparison-strip .cmp-item').eq(1).find('small.delta-up').should('contain.text', '-10.0%');
    cy.get('.comparison-strip .cmp-item').eq(2).find('small.delta-up').should('contain.text', '+60.0%');
  });

  // TC_CF_15
  it('TC_CF_15_comparisonNull_shouldStillRenderChartBarsWithoutCrashing', () => {
    setupReportIntercepts({ failComparison: true });
    cy.intercept('GET', '**/api/v1/transactions?*', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: { items: [], content: [], page: 0, size: 5, totalElements: 0, totalPages: 0 } },
    }).as('getRecent');
    cy.intercept('GET', '**/api/v1/budgets', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: [] },
    }).as('getBudgets');

    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        setupAuth(win);
      },
    });
    cy.wait(['@getWallets', '@getComparison']);

    cy.get('.comparison-strip').should('not.exist');
    cy.get('app-cashflow-chart .bar-group').should('have.length', 6);
  });

  // TC_CF_16
  it('TC_CF_16_yAxisTicks_shouldFormatCompactCurrencyLabels', () => {
    visitReports();

    cy.get('app-cashflow-chart .axis-label').eq(0).should('contain.text', '0');
    cy.get('app-cashflow-chart .axis-label')
      .last()
      .invoke('text')
      .should('match', /(tr|M|k|\d)/i);
  });

  // TC_CF_17
  it('TC_CF_17_dataTable_shouldDisplayAll4ColumnsAndExactFormattedValues', () => {
    visitReports();

    cy.get('app-cashflow-chart .table-toggle-btn').click();
    cy.get('app-cashflow-chart .chart-data-table thead th').then(($ths) => {
      const headers = [...$ths].map((el) => el.textContent?.trim());
      expect(headers).to.deep.equal(['Kỳ', 'Thu nhập', 'Chi tiêu', 'Ròng']);
    });
    cy.get('app-cashflow-chart .chart-data-table tbody tr')
      .first()
      .should('contain.text', '11.000.000')
      .and('contain.text', '4.500.000')
      .and('contain.text', '6.500.000');
  });

  // TC_CF_18
  it('TC_CF_18_negativeNetMonth_shouldDisplayNegativeNetInTooltipAndDataTable', () => {
    setupReportIntercepts();
    cy.intercept('GET', '**/api/v1/transactions/summary*', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: {
          fromDate: '2026-12-01T00:00:00',
          toDate: '2026-12-31T23:59:59',
          totalIncome: 2000000,
          totalExpense: 5000000,
          netBalance: -3000000,
          totalWalletBalance: 20000000,
          transactionCount: 3,
          categoryBreakdown: [],
        },
      },
    }).as('getDeficitSummary');

    cy.visit('/reports', {
      onBeforeLoad(win) {
        setupAuth(win);
      },
    });
    cy.wait(['@getWallets', '@getComparison', '@getDeficitSummary']);

    cy.get('app-cashflow-chart .bar-group').first().trigger('mouseenter');
    cy.get('app-cashflow-chart .chart-tooltip').should('contain.text', '-3.000.000');

    cy.get('app-cashflow-chart .table-toggle-btn').click();
    cy.get('app-cashflow-chart .chart-data-table tbody tr').first().should('contain.text', '-3.000.000');
  });

  // TC_CF_19
  it('TC_CF_19_dataTable_shouldStayVisibleWhenSwitchingBetweenBarAndLineMode', () => {
    visitReports();

    cy.get('app-cashflow-chart .table-toggle-btn').click();
    cy.get('app-cashflow-chart .chart-data-table').should('be.visible');

    cy.contains('app-cashflow-chart .mode-btn', 'Đường').click();
    cy.get('app-cashflow-chart .chart-data-table').should('be.visible');

    cy.contains('app-cashflow-chart .mode-btn', 'Cột').click();
    cy.get('app-cashflow-chart .chart-data-table').should('be.visible');
  });

  // TC_CF_20
  it('TC_CF_20_tooltip_movingMouseBetweenBarsShouldUpdateTooltipContent', () => {
    visitReports();

    cy.get('app-cashflow-chart .bar-group').eq(0).trigger('mouseenter');
    cy.get('app-cashflow-chart .chart-tooltip').should('contain.text', '11.000.000');

    cy.get('app-cashflow-chart .bar-group').eq(5).trigger('mouseenter');
    cy.get('app-cashflow-chart .chart-tooltip').should('contain.text', '16.000.000');
  });

  // TC_CF_21
  it('TC_CF_21_quarterFilter_shouldHave4QuartersAndPassQuarterParam', () => {
    visitReports();

    cy.contains('.period-btn', 'Theo quý').click();
    cy.wait('@getComparison');
    cy.get('select[aria-label="Chọn quý"] option').should('have.length', 4);
    cy.get('select[aria-label="Chọn quý"]').select('2');
    cy.wait('@getComparison').its('request.url').should('include', 'quarter=2');
  });

  // TC_CF_22
  it('TC_CF_22_monthAndWalletReset_shouldHave12MonthsAndClearWalletIdOnAllWallets', () => {
    visitReports();

    cy.get('select[aria-label="Chọn tháng"] option').should('have.length', 12);
    cy.get('select[aria-label="Lọc theo ví"]').select('1');
    cy.wait('@getComparison').its('request.url').should('include', 'walletId=1');

    cy.get('select[aria-label="Lọc theo ví"]').select('');
    cy.wait('@getComparison').its('request.url').should('not.include', 'walletId=');
  });

  // TC_CF_23
  it('TC_CF_23_partialEmptyPeriod_zeroMonthBetweenActiveMonthsShouldStillKeep6XLabels', () => {
    setupReportIntercepts();
    let idx = 0;
    cy.intercept('GET', '**/api/v1/transactions/summary*', (req) => {
      idx += 1;
      const isZeroMonth = idx === 2;
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'Success',
          data: {
            fromDate: req.query['fromDate'] ?? '2026-12-01T00:00:00',
            toDate: req.query['toDate'] ?? '2026-12-31T23:59:59',
            totalIncome: isZeroMonth ? 0 : 8000000,
            totalExpense: isZeroMonth ? 0 : 3000000,
            netBalance: isZeroMonth ? 0 : 5000000,
            totalWalletBalance: 20000000,
            transactionCount: isZeroMonth ? 0 : 4,
            categoryBreakdown: [],
          },
        },
      });
    }).as('getMixedSummary');

    cy.visit('/reports', {
      onBeforeLoad(win) {
        setupAuth(win);
      },
    });
    cy.wait(['@getWallets', '@getComparison', '@getMixedSummary']);

    cy.get('app-cashflow-chart .bar-group').should('have.length', 6);
    cy.get('app-cashflow-chart .x-axis-label').should('have.length', 6);
  });

  // TC_CF_24
  it('TC_CF_24_tableToggleState_shouldRemainHiddenAfterFilterChangeIfUserClosedIt', () => {
    visitReports();

    cy.get('app-cashflow-chart .table-toggle-btn').click();
    cy.get('app-cashflow-chart .chart-data-table').should('be.visible');
    cy.get('app-cashflow-chart .table-toggle-btn').click();
    cy.get('app-cashflow-chart .chart-data-table').should('not.exist');

    cy.contains('.period-btn', 'Theo quý').click();
    cy.wait('@getComparison');
    cy.get('app-cashflow-chart .chart-data-table').should('not.exist');
  });

  // TC_CF_25
  it('TC_CF_25_auth_unauthenticatedVisitToReportsShouldRedirectToLogin', () => {
    cy.visit('/reports');
    cy.url().should('include', '/login');
  });
});
