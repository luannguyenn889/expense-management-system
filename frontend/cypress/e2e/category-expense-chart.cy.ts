export {};

const sampleWallets = [
  { walletId: 1, walletName: 'Ví Tiền Mặt', walletType: 'CASH', balance: 5000000, isActive: true },
];

const sampleExpenseCategories = [
  { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
  { categoryId: 2, userId: null, categoryName: 'Di chuyển', categoryType: 'EXPENSE', isActive: true },
  { categoryId: 3, userId: 1, categoryName: 'Mua sắm', categoryType: 'EXPENSE', isActive: true },
  { categoryId: 4, userId: 1, categoryName: 'Giải trí', categoryType: 'EXPENSE', isActive: true },
  { categoryId: 5, userId: 1, categoryName: 'Sức khỏe', categoryType: 'EXPENSE', isActive: true },
];

const sampleCategoryStats = [
  { categoryId: 2, categoryName: 'Di chuyển', categoryType: 'EXPENSE', totalAmount: 1500000, percentage: 25, transactionCount: 3 },
  { categoryId: 1, categoryName: 'Ăn uống', categoryType: 'EXPENSE', totalAmount: 3600000, percentage: 60, transactionCount: 7 },
  { categoryId: 3, categoryName: 'Mua sắm', categoryType: 'EXPENSE', totalAmount: 900000, percentage: 15, transactionCount: 2 },
];

const setupAuth = (win: Window) => {
  win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
  win.sessionStorage.setItem('expense-management-user-full-name', 'Trần Minh Vương');
  win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
  win.sessionStorage.setItem('expense-management-user-email', 'vuong@gmail.com');
  win.sessionStorage.setItem('expense-management-user-role', 'USER');
};

const setupIntercepts = (options?: {
  stats?: typeof sampleCategoryStats;
  categories?: typeof sampleExpenseCategories;
  delayMs?: number;
  failStats?: boolean;
}) => {
  const stats = options?.stats ?? sampleCategoryStats;
  const categories = options?.categories ?? sampleExpenseCategories;

  cy.intercept('GET', '**/api/v1/wallets*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: sampleWallets },
  }).as('getWallets');

  cy.intercept('GET', '**/api/v1/categories*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: categories },
  }).as('getCategories');

  cy.intercept('GET', '**/api/v1/budgets/alerts*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: [] },
  }).as('getAlerts');

  cy.intercept('GET', '**/api/v1/transactions/comparison*', {
    statusCode: 200,
    body: {
      code: 200,
      message: 'Success',
      data: {
        currentIncome: 10000000,
        currentExpense: 6000000,
        currentNet: 4000000,
        previousIncome: 9000000,
        previousExpense: 5000000,
        previousNet: 4000000,
        incomeDifference: 1000000,
        expenseDifference: 1000000,
        netDifference: 0,
        incomeChangePercentage: 11.1,
        expenseChangePercentage: 20,
        netChangePercentage: 0,
      },
    },
  }).as('getComparison');

  cy.intercept('GET', '**/api/v1/transactions/summary*', {
    statusCode: 200,
    body: {
      code: 200,
      message: 'Success',
      data: {
        fromDate: '2026-12-01T00:00:00',
        toDate: '2026-12-31T23:59:59',
        totalIncome: 10000000,
        totalExpense: 6000000,
        netBalance: 4000000,
        totalWalletBalance: 5000000,
        transactionCount: 12,
        categoryBreakdown: stats,
      },
    },
  }).as('getSummary');

  cy.intercept('GET', '**/api/v1/transactions/category-stats*', (req) => {
    if (options?.failStats) {
      req.reply({
        delay: options?.delayMs ?? 0,
        statusCode: 500,
        body: { code: 500, message: 'Không thể tải thống kê danh mục' },
      });
      return;
    }
    req.reply({
      delay: options?.delayMs ?? 0,
      statusCode: 200,
      body: { code: 200, message: 'Success', data: stats },
    });
  }).as('getCategoryStats');
};

const visitReports = (options?: Parameters<typeof setupIntercepts>[0]) => {
  setupIntercepts(options);
  cy.visit('/reports', {
    onBeforeLoad(win) {
      setupAuth(win);
    },
  });
  if (!options?.delayMs && !options?.failStats) {
    cy.wait(['@getWallets', '@getCategories', '@getCategoryStats'], { timeout: 15000 });
  }
};

describe('CNTT46-76: E2E Automation Test - Biểu Đồ Chi Tiêu Theo Danh Mục', () => {
  // =========================================================
  // NHÓM 1: BIỂU ĐỒ TRÒN (DONUT), SẮP XẾP & TỶ TRỌNG
  // =========================================================

  // TC_CEC_01
  it('TC_CEC_01_donutMode_shouldRenderSlicesSortedDescendingAndTotalAtCenter', () => {
    visitReports();

    cy.get('#category-chart-title').should('contain.text', 'Chi tiêu theo danh mục');
    cy.contains('app-category-expense-chart .mode-btn', 'Tròn').should('have.attr', 'aria-pressed', 'true');
    cy.get('app-category-expense-chart .donut-slice').should('have.length', 3);

    cy.get('.donut-center')
      .should('contain.text', 'Tổng chi tiêu')
      .and('contain.text', '6.000.000')
      .and('contain.text', '3 danh mục');

    cy.get('.cat-legend-item').eq(0).should('contain.text', 'Ăn uống').and('contain.text', '60%').and('contain.text', '(7 GD)');
    cy.get('.cat-legend-item').eq(1).should('contain.text', 'Di chuyển').and('contain.text', '25%').and('contain.text', '(3 GD)');
    cy.get('.cat-legend-item').eq(2).should('contain.text', 'Mua sắm').and('contain.text', '15%').and('contain.text', '(2 GD)');
  });

  // TC_CEC_02
  it('TC_CEC_02_donutHoverAndFocus_shouldUpdateCenterLabelAndHighlightLegend', () => {
    visitReports();

    cy.get('app-category-expense-chart .donut-slice').eq(1).trigger('mouseenter', { force: true });
    cy.get('.donut-center')
      .should('contain.text', 'Di chuyển')
      .and('contain.text', '1.500.000')
      .and('contain.text', '25%');
    cy.get('.cat-legend-item').eq(1).should('have.class', 'cat-legend-active');

    cy.get('.donut-wrap').trigger('mouseleave');
    cy.get('.donut-center').should('contain.text', 'Tổng chi tiêu').and('contain.text', '6.000.000');
  });

  // TC_CEC_03
  it('TC_CEC_03_legendHoverAndFocus_shouldHighlightSliceAndUpdateDonutCenter', () => {
    visitReports();

    cy.get('.cat-legend-item').eq(2).trigger('mouseenter');
    cy.get('.donut-center')
      .should('contain.text', 'Mua sắm')
      .and('contain.text', '900.000')
      .and('contain.text', '15%');
    cy.get('app-category-expense-chart .donut-slice').eq(2).should('have.class', 'donut-slice-active');

    cy.get('.cat-legend-item').eq(2).trigger('mouseleave');
    cy.get('.donut-center').should('contain.text', 'Tổng chi tiêu');
  });

  // =========================================================
  // NHÓM 2: CHẾ ĐỘ THANH NGANG (BAR) & DANH MỤC CHƯA CHI
  // =========================================================

  // TC_CEC_04
  it('TC_CEC_04_barMode_shouldHideDonutSvgAndExpandLegendBarsFullWidth', () => {
    visitReports();

    cy.contains('app-category-expense-chart .mode-btn', 'Thanh').click();
    cy.contains('app-category-expense-chart .mode-btn', 'Thanh').should('have.attr', 'aria-pressed', 'true');
    cy.get('app-category-expense-chart .donut-svg').should('not.exist');
    cy.get('app-category-expense-chart .cat-legend-list').should('have.class', 'cat-legend-full');
    cy.get('app-category-expense-chart .cat-legend-item').should('have.length', 3);

    cy.contains('app-category-expense-chart .mode-btn', 'Tròn').click();
    cy.get('app-category-expense-chart .donut-svg').should('be.visible');
  });

  // TC_CEC_05
  it('TC_CEC_05_zeroSpendCategories_shouldToggleListAndShow0Percent', () => {
    visitReports();

    cy.get('.zero-toggle-btn')
      .should('contain.text', 'Danh mục chưa có chi tiêu (2)')
      .and('have.attr', 'aria-expanded', 'false')
      .click();

    cy.get('.zero-toggle-btn').should('have.attr', 'aria-expanded', 'true');
    cy.get('.zero-list li').should('have.length', 2);
    cy.get('.zero-list')
      .should('contain.text', 'Giải trí')
      .and('contain.text', 'Sức khỏe')
      .and('contain.text', '0 đ (0%)');

    cy.get('.zero-toggle-btn').click();
    cy.get('.zero-list').should('not.exist');
  });

  // TC_CEC_06
  it('TC_CEC_06_zeroSpendCategories_shouldNotRenderBoxWhenAllCategoriesHaveSpending', () => {
    visitReports({
      categories: sampleExpenseCategories.slice(0, 3),
    });

    cy.get('.zero-categories-box').should('not.exist');
  });

  // TC_CEC_07
  it('TC_CEC_07_fallbackCategoryNameAndPercentage_shouldHandleMissingFields', () => {
    visitReports({
      stats: [
        { categoryId: null as unknown as number, categoryName: '', categoryType: 'EXPENSE', totalAmount: 1000000, percentage: 0, transactionCount: 1 },
        { categoryId: 2, categoryName: 'Di chuyển', categoryType: 'EXPENSE', totalAmount: 1000000, percentage: 0, transactionCount: 1 },
      ],
    });

    cy.get('.cat-legend-item').should('contain.text', 'Không phân loại').and('contain.text', '50%');
  });

  // =========================================================
  // NHÓM 3: LOADING, EMPTY STATE, LỖI API & RESPONSIVE
  // =========================================================

  // TC_CEC_08
  it('TC_CEC_08_loading_shouldShowSkeletonRingAndBars', () => {
    visitReports({ delayMs: 1500 });

    cy.get('app-category-expense-chart .cat-skeleton').should('have.attr', 'aria-busy', 'true');
    cy.get('app-category-expense-chart .cat-skeleton-ring').should('be.visible');
    cy.wait('@getCategoryStats');
    cy.get('app-category-expense-chart .cat-skeleton').should('not.exist');
  });

  // TC_CEC_09
  it('TC_CEC_09_emptyState_noExpenseStatsShouldShowEmptyMessageAndZeroList', () => {
    visitReports({ stats: [] });

    cy.get('app-category-expense-chart .cat-empty')
      .should('be.visible')
      .and('contain.text', 'Chưa có khoản chi tiêu nào');
    cy.get('app-category-expense-chart .donut-svg').should('not.exist');
    cy.get('.zero-toggle-btn').should('contain.text', 'Danh mục chưa có chi tiêu (5)');
  });

  // TC_CEC_10
  it('TC_CEC_10_errorState_categoryStatsFailureShouldShowErrorAndRetry', () => {
    visitReports({ failStats: true });
    cy.wait('@getCategoryStats');

    cy.get('app-category-expense-chart .cat-error').should('be.visible').and('contain.text', 'Thử lại');

    setupIntercepts();
    cy.get('app-category-expense-chart .cat-error button').click();
    cy.wait('@getCategoryStats');

    cy.get('app-category-expense-chart .cat-error').should('not.exist');
    cy.get('app-category-expense-chart .donut-slice').should('have.length', 3);
  });

  // TC_CEC_11
  it('TC_CEC_11_filters_changingPeriodOrWalletShouldReloadCategoryStats', () => {
    visitReports();

    cy.get('select[aria-label="Lọc theo ví"]').select('1');
    cy.wait('@getCategoryStats').its('request.url').should('include', 'walletId=1');

    cy.contains('.period-btn', 'Theo quý').click();
    cy.wait('@getCategoryStats').its('request.url').should('include', 'period=QUARTER');
    cy.get('app-category-expense-chart .cat-chart-subtitle').should('contain.text', 'Quý');
  });

  // TC_CEC_12
  it('TC_CEC_12_responsive_mobileViewportShouldRenderDonutAndLegendCleanly', () => {
    cy.viewport(375, 812);
    visitReports();

    cy.get('app-category-expense-chart .donut-svg').should('be.visible');
    cy.get('app-category-expense-chart .cat-legend-item').should('have.length', 3);
  });

  // TC_CEC_13
  it('TC_CEC_13_dashboardIntegration_shouldShowCategoryChartWithActivePeriodLabel', () => {
    setupIntercepts();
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
    cy.wait(['@getWallets', '@getSummary']);

    cy.get('app-category-expense-chart .cat-chart-subtitle').should('contain.text', 'Tháng này');
    cy.get('app-category-expense-chart .donut-slice').should('have.length', 3);
  });

  // TC_CEC_14
  it('TC_CEC_14_zeroSpendCategories_shouldIgnoreIncomeAndInactiveCategories', () => {
    visitReports({
      categories: [
        ...sampleExpenseCategories,
        { categoryId: 6, userId: 1, categoryName: 'Danh mục tạm ngưng', categoryType: 'EXPENSE', isActive: false },
        { categoryId: 7, userId: 1, categoryName: 'Lương', categoryType: 'INCOME' as 'EXPENSE', isActive: true },
      ],
    });

    cy.get('.zero-toggle-btn').should('contain.text', 'Danh mục chưa có chi tiêu (2)').click();
    cy.get('.zero-list').should('not.contain.text', 'Danh mục tạm ngưng').and('not.contain.text', 'Lương');
  });

  // TC_CEC_15
  it('TC_CEC_15_singleCategory_shouldShow100PercentAndSingleSlice', () => {
    visitReports({
      stats: [
        { categoryId: 1, categoryName: 'Ăn uống', categoryType: 'EXPENSE', totalAmount: 2500000, percentage: 100, transactionCount: 4 },
      ],
    });

    cy.get('app-category-expense-chart .donut-slice').should('have.length', 1);
    cy.get('.donut-center').should('contain.text', '2.500.000').and('contain.text', '1 danh mục');
    cy.get('.cat-legend-item').first().should('contain.text', '100%');
  });

  // TC_CEC_16
  it('TC_CEC_16_manyCategories_shouldCyclePaletteColorsWithoutError', () => {
    const manyStats = Array.from({ length: 10 }, (_, idx) => ({
      categoryId: idx + 1,
      categoryName: `Danh mục ${idx + 1}`,
      categoryType: 'EXPENSE' as const,
      totalAmount: (10 - idx) * 100000,
      percentage: 10,
      transactionCount: 1,
    }));
    visitReports({ stats: manyStats });

    cy.get('app-category-expense-chart .donut-slice').should('have.length', 10);
    cy.get('app-category-expense-chart .cat-legend-item').should('have.length', 10);
  });

  // TC_CEC_17
  it('TC_CEC_17_barMode_keyboardFocusShouldStillHighlightLegendItem', () => {
    visitReports();

    cy.contains('app-category-expense-chart .mode-btn', 'Thanh').click();
    cy.get('.cat-legend-item').eq(1).focus().should('have.class', 'cat-legend-active');
    cy.get('.cat-legend-item').eq(1).blur().should('not.have.class', 'cat-legend-active');
  });

  // TC_CEC_18
  it('TC_CEC_18_donutSliceKeyboardFocus_shouldUpdateCenterDisplay', () => {
    visitReports();

    cy.get('app-category-expense-chart .donut-slice').eq(0).focus();
    cy.get('.donut-center').should('contain.text', 'Ăn uống').and('contain.text', '60%');

    cy.get('app-category-expense-chart .donut-slice').eq(0).blur();
    cy.get('.donut-center').should('contain.text', 'Tổng chi tiêu');
  });

  // TC_CEC_19
  it('TC_CEC_19_zeroAmountStats_shouldBeFilteredOutFromSpentSlices', () => {
    visitReports({
      stats: [
        ...sampleCategoryStats,
        { categoryId: 4, categoryName: 'Giải trí', categoryType: 'EXPENSE', totalAmount: 0, percentage: 0, transactionCount: 0 },
      ],
    });

    cy.get('app-category-expense-chart .donut-slice').should('have.length', 3);
    cy.get('.zero-toggle-btn').should('contain.text', 'Danh mục chưa có chi tiêu (2)');
  });

  // TC_CEC_20
  it('TC_CEC_20_modeState_shouldKeepBarModeAfterChangingPeriodFilter', () => {
    visitReports();

    cy.contains('app-category-expense-chart .mode-btn', 'Thanh').click();
    cy.get('app-category-expense-chart .donut-svg').should('not.exist');

    cy.contains('.period-btn', 'Theo năm').click();
    cy.wait('@getCategoryStats');
    cy.get('app-category-expense-chart .donut-svg').should('not.exist');
    cy.get('app-category-expense-chart .cat-legend-list').should('have.class', 'cat-legend-full');
  });
});
