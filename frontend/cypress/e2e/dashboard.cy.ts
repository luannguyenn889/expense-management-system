export {};

interface MockWallet {
  walletId: number;
  walletName: string;
  walletType: 'CASH' | 'BANK_ACCOUNT' | 'MOMO';
  balance: number;
  isActive: boolean;
}

interface MockFinancialSummary {
  fromDate: string;
  toDate: string;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  totalWalletBalance: number;
  transactionCount: number;
  categoryBreakdown: Array<{
    categoryName: string;
    categoryType: 'INCOME' | 'EXPENSE';
    totalAmount: number;
    percentage: number;
  }>;
}

const sampleWallets: MockWallet[] = [
  { walletId: 1, walletName: 'Ví Tiền Mặt', walletType: 'CASH', balance: 5000000, isActive: true },
  {
    walletId: 2,
    walletName: 'Ví Vietcombank',
    walletType: 'BANK_ACCOUNT',
    balance: 15000000,
    isActive: true,
  },
  { walletId: 3, walletName: 'Ví MoMo Cũ', walletType: 'MOMO', balance: 200000, isActive: false },
];

const sampleSummary: MockFinancialSummary = {
  fromDate: '2026-12-01T00:00:00',
  toDate: '2026-12-31T23:59:59',
  totalIncome: 15000000,
  totalExpense: 5400000,
  netBalance: 9600000,
  totalWalletBalance: 20000000,
  transactionCount: 8,
  categoryBreakdown: [
    { categoryName: 'Ăn uống', categoryType: 'EXPENSE', totalAmount: 3400000, percentage: 63 },
    { categoryName: 'Di chuyển', categoryType: 'EXPENSE', totalAmount: 2000000, percentage: 37 },
    { categoryName: 'Lương', categoryType: 'INCOME', totalAmount: 15000000, percentage: 100 },
  ],
};

const emptySummary: MockFinancialSummary = {
  fromDate: '2026-11-01T00:00:00',
  toDate: '2026-11-30T23:59:59',
  totalIncome: 0,
  totalExpense: 0,
  netBalance: 0,
  totalWalletBalance: 20000000,
  transactionCount: 0,
  categoryBreakdown: [],
};

const sampleRecentTransactions = [
  {
    transactionId: 101,
    walletId: 2,
    walletName: 'Ví Vietcombank',
    destinationWalletId: null,
    destinationWalletName: null,
    categoryId: 1,
    categoryName: 'Lương',
    transactionType: 'INCOME',
    amount: 15000000,
    transactionDate: '2026-12-10T09:00:00',
    note: 'Lương tháng 12',
  },
  {
    transactionId: 102,
    walletId: 1,
    walletName: 'Ví Tiền Mặt',
    destinationWalletId: null,
    destinationWalletName: null,
    categoryId: 2,
    categoryName: 'Ăn uống',
    transactionType: 'EXPENSE',
    amount: 3400000,
    transactionDate: '2026-12-12T12:30:00',
    note: 'Ăn trưa nhóm',
  },
  {
    transactionId: 103,
    walletId: 2,
    walletName: 'Ví Vietcombank',
    destinationWalletId: 1,
    destinationWalletName: 'Ví Tiền Mặt',
    categoryId: null,
    categoryName: null,
    transactionType: 'TRANSFER',
    amount: 1000000,
    transactionDate: '2026-12-15T15:00:00',
    note: null,
  },
];

const sampleBudgets = [
  {
    budgetId: 1,
    categoryId: 2,
    categoryName: 'Ăn uống',
    limitAmount: 3000000,
    spentAmount: 3400000,
    remainingAmount: -400000,
    usagePercentage: 113.3,
    warningStatus: 'EXCEEDED',
    isActive: true,
    startDate: '2026-12-01',
    endDate: '2026-12-31',
  },
  {
    budgetId: 2,
    categoryId: 3,
    categoryName: 'Di chuyển',
    limitAmount: 2200000,
    spentAmount: 2000000,
    remainingAmount: 200000,
    usagePercentage: 90.9,
    warningStatus: 'NEAR_LIMIT',
    isActive: true,
    startDate: '2026-12-01',
    endDate: '2026-12-31',
  },
  {
    budgetId: 3,
    categoryId: 4,
    categoryName: 'Mua sắm',
    limitAmount: 2000000,
    spentAmount: 500000,
    remainingAmount: 1500000,
    usagePercentage: 25,
    warningStatus: 'NORMAL',
    isActive: true,
    startDate: '2026-12-01',
    endDate: '2026-12-31',
  },
  {
    budgetId: 4,
    categoryId: 5,
    categoryName: 'Giải trí',
    limitAmount: 1000000,
    spentAmount: 100000,
    remainingAmount: 900000,
    usagePercentage: 10,
    warningStatus: 'NORMAL',
    isActive: false,
    startDate: '2026-12-01',
    endDate: '2026-12-31',
  },
];

const setupAuth = (win: Window) => {
  win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
  win.sessionStorage.setItem('expense-management-user-full-name', 'Trần Minh Vương');
  win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
  win.sessionStorage.setItem('expense-management-user-email', 'vuong@gmail.com');
  win.sessionStorage.setItem('expense-management-user-role', 'USER');
};

const setupDefaultDashboardIntercepts = (options?: {
  wallets?: MockWallet[];
  summary?: MockFinancialSummary;
  recent?: typeof sampleRecentTransactions;
  budgets?: typeof sampleBudgets;
}) => {
  const wallets = options?.wallets ?? sampleWallets;
  const summary = options?.summary ?? sampleSummary;
  const recent = options?.recent ?? sampleRecentTransactions;
  const budgets = options?.budgets ?? [];

  cy.intercept('GET', '**/api/v1/wallets*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: wallets },
  }).as('getWallets');

  cy.intercept('GET', '**/api/v1/categories*', {
    statusCode: 200,
    body: {
      code: 200,
      message: 'Success',
      data: [
        { categoryId: 2, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
        { categoryId: 3, userId: null, categoryName: 'Di chuyển', categoryType: 'EXPENSE', isActive: true },
      ],
    },
  }).as('getCategories');

  cy.intercept('GET', '**/api/v1/budgets/alerts*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: budgets.filter((b) => b.warningStatus !== 'NORMAL' && b.isActive) },
  }).as('getBudgetAlerts');

  cy.intercept('GET', '**/api/v1/budgets', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: budgets },
  }).as('getBudgets');

  cy.intercept('GET', '**/api/v1/transactions/summary*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: summary },
  }).as('getSummary');

  cy.intercept('GET', '**/api/v1/transactions/comparison*', {
    statusCode: 200,
    body: {
      code: 200,
      message: 'Success',
      data: {
        currentIncome: summary.totalIncome,
        currentExpense: summary.totalExpense,
        previousIncome: 12000000,
        previousExpense: 6000000,
        incomeChangePercentage: 25,
        expenseChangePercentage: -10,
      },
    },
  }).as('getComparison');

  cy.intercept('GET', '**/api/v1/transactions?*', {
    statusCode: 200,
    body: {
      code: 200,
      message: 'Success',
      data: {
        items: recent,
        content: recent,
        page: 0,
        size: 5,
        totalElements: recent.length,
        totalPages: recent.length > 0 ? 1 : 0,
      },
    },
  }).as('getRecentTransactions');
};

const visitDashboard = (options?: Parameters<typeof setupDefaultDashboardIntercepts>[0]) => {
  setupDefaultDashboardIntercepts(options);
  cy.visit('/dashboard', {
    onBeforeLoad(win) {
      setupAuth(win);
    },
  });
  cy.wait(['@getWallets', '@getSummary', '@getRecentTransactions'], { timeout: 15000 });
};

describe('CNTT46-74: E2E Automation Test - Dashboard Tổng Quan Tài Chính', () => {
  // =========================================================
  // NHÓM 1: HIỂN THỊ SỐ LIỆU KPI & ĐỊNH DẠNG
  // =========================================================

  // TC_DB_01
  it('TC_DB_01_kpiCards_shouldRenderAll4MetricsAndExpenseRatio', () => {
    visitDashboard();

    cy.get('.income-card .summary-value').should('contain.text', '15.000.000');
    cy.get('.expense-card .summary-value').should('contain.text', '5.400.000');
    cy.get('.expense-card .summary-footnote').should('contain.text', 'Chiếm 36% tổng thu trong kỳ');
    cy.get('.net-card .summary-value.kpi-income').should('contain.text', '9.600.000');
    cy.get('.balance-card .summary-value').should('contain.text', '20.000.000');
    cy.get('.balance-card .summary-footnote').should('contain.text', '2/3 ví đang hoạt động');
  });

  // TC_DB_02
  it('TC_DB_02_netBalance_negativeShouldRenderExpenseWarningColor', () => {
    visitDashboard({
      summary: {
        ...sampleSummary,
        totalIncome: 3000000,
        totalExpense: 5500000,
        netBalance: -2500000,
      },
    });

    cy.get('.net-card .summary-value.kpi-expense').should('contain.text', '-2.500.000');
  });

  // TC_DB_03
  it('TC_DB_03_zeroIncome_shouldHideExpenseRatioAndShowTransactionCount', () => {
    visitDashboard({
      summary: {
        ...sampleSummary,
        totalIncome: 0,
        totalExpense: 1200000,
        netBalance: -1200000,
        transactionCount: 4,
      },
    });

    cy.get('.expense-card .summary-footnote')
      .should('not.contain.text', 'Chiếm')
      .and('contain.text', '4 giao dịch thu/chi');
  });

  // =========================================================
  // NHÓM 2: BỘ LỌC THỜI GIAN & KHOẢNG NGÀY TÙY CHỌN
  // =========================================================

  // TC_DB_04
  it('TC_DB_04_periodFilter_defaultThisMonthAndSwitchPresetsShouldReloadOverview', () => {
    visitDashboard();

    cy.contains('.period-tab', 'Tháng này').should('have.attr', 'aria-pressed', 'true');

    cy.intercept('GET', '**/api/v1/transactions/summary*', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: emptySummary },
    }).as('getLastMonthSummary');

    cy.contains('.period-tab', 'Tháng trước').click();
    cy.wait('@getLastMonthSummary');

    cy.contains('.period-tab', 'Tháng trước').should('have.attr', 'aria-pressed', 'true');
    cy.get('.income-card .summary-footnote').should('contain.text', 'Tháng trước');

    cy.contains('.period-tab', 'Quý này').click();
    cy.wait('@getLastMonthSummary');
    cy.contains('.period-tab', 'Quý này').should('have.attr', 'aria-pressed', 'true');
    cy.get('.income-card .summary-footnote').should('contain.text', 'Quý này');

    cy.contains('.period-tab', 'Năm nay').click();
    cy.wait('@getLastMonthSummary');
    cy.contains('.period-tab', 'Năm nay').should('have.attr', 'aria-pressed', 'true');
    cy.get('.income-card .summary-footnote').should('contain.text', 'Năm nay');
  });

  // TC_DB_05
  it('TC_DB_05_customPeriod_validDatesShouldQueryExactIsoRangeAndUpdateLabel', () => {
    visitDashboard();

    cy.intercept('GET', '**/api/v1/transactions/summary*', (req) => {
      if (
        req.query['fromDate'] === '2026-10-01T00:00:00' &&
        req.query['toDate'] === '2026-10-31T23:59:59'
      ) {
        req.alias = 'getCustomSummary';
      }
      req.reply({ statusCode: 200, body: { code: 200, message: 'Success', data: sampleSummary } });
    });

    cy.contains('.period-tab', 'Tùy chọn').click();
    cy.get('.custom-range-bar').should('be.visible');
    cy.get('.custom-range-bar input[formControlName="fromDate"]').clear().type('2026-10-01');
    cy.get('.custom-range-bar input[formControlName="toDate"]').clear().type('2026-10-31');
    cy.get('.range-apply-btn').click();
    cy.wait('@getCustomSummary');

    cy.get('.income-card .summary-value').should('contain.text', '15.000.000');
    cy.get('.income-card .summary-footnote').should('contain.text', '01/10/2026 – 31/10/2026');
    cy.get('.transactions-preview').should('contain.text', '01/10/2026 – 31/10/2026');
  });

  // TC_DB_06
  it('TC_DB_06_customPeriod_emptyDateShouldShowValidationError', () => {
    visitDashboard();

    cy.contains('.period-tab', 'Tùy chọn').click();
    cy.get('.custom-range-bar input[formControlName="fromDate"]').clear();
    cy.get('.range-apply-btn').click();

    cy.get('.range-error-text').should(
      'contain.text',
      'Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.',
    );
  });

  // TC_DB_07
  it('TC_DB_07_customPeriod_fromAfterToShouldShowValidationError', () => {
    visitDashboard();

    cy.contains('.period-tab', 'Tùy chọn').click();
    cy.get('.custom-range-bar input[formControlName="fromDate"]').clear().type('2026-12-25');
    cy.get('.custom-range-bar input[formControlName="toDate"]').clear().type('2026-12-05');
    cy.get('.range-apply-btn').click();

    cy.get('.range-error-text').should(
      'contain.text',
      'Ngày bắt đầu không được sau ngày kết thúc.',
    );
  });

  // TC_DB_08
  it('TC_DB_08_customPeriod_switchingBackToPresetShouldClearCustomError', () => {
    visitDashboard();

    cy.contains('.period-tab', 'Tùy chọn').click();
    cy.get('.custom-range-bar input[formControlName="fromDate"]').clear();
    cy.get('.range-apply-btn').click();
    cy.get('.range-error-text').should('be.visible');

    cy.contains('.period-tab', 'Tháng này').click();
    cy.get('.custom-range-bar').should('not.exist');
  });

  // =========================================================
  // NHÓM 3: BỘ LỌC THEO VÍ & KẾT HỢP BỘ LỌC
  // =========================================================

  // TC_DB_09
  it('TC_DB_09_walletFilter_selectingWalletShouldUpdateCardLabelBalanceAndHighlightRow', () => {
    visitDashboard();

    cy.intercept('GET', '**/api/v1/transactions/summary*', (req) => {
      if (req.query['walletId'] === '1') {
        req.reply({
          statusCode: 200,
          body: {
            code: 200,
            message: 'Success',
            data: { ...sampleSummary, totalIncome: 0, totalExpense: 3400000, netBalance: -3400000 },
          },
        });
        return;
      }
      req.reply({ statusCode: 200, body: { code: 200, message: 'Success', data: sampleSummary } });
    }).as('getWalletSummary');

    cy.get('select[aria-label="Lọc theo ví"]').select('1');
    cy.wait('@getWalletSummary');

    cy.get('.balance-card').should('contain.text', 'SỐ DƯ VÍ ĐANG CHỌN');
    cy.get('.balance-card .summary-value').should('contain.text', '5.000.000');
    cy.get('.balance-card .summary-footnote').should('contain.text', 'Ví Tiền Mặt');
    cy.get('.dashboard-wallet-list li.wallet-row-selected').should('contain.text', 'Ví Tiền Mặt');
  });

  // TC_DB_10
  it('TC_DB_10_walletFilter_resettingToAllWalletsShouldRestoreTotalBalanceCard', () => {
    visitDashboard();

    cy.get('select[aria-label="Lọc theo ví"]').select('2');
    cy.get('.balance-card').should('contain.text', 'SỐ DƯ VÍ ĐANG CHỌN');

    cy.get('select[aria-label="Lọc theo ví"]').select('');
    cy.get('.balance-card').should('contain.text', 'TỔNG SỐ DƯ VÍ');
    cy.get('.balance-card .summary-value').should('contain.text', '20.000.000');
  });

  // TC_DB_11
  it('TC_DB_11_combinedFilter_periodAndWalletShouldPassBothParamsToApi', () => {
    visitDashboard();

    cy.intercept('GET', '**/api/v1/transactions/summary*', (req) => {
      if (req.query['walletId'] === '2') {
        expect(req.query['fromDate']).to.be.a('string').and.not.be.empty;
        expect(req.query['toDate']).to.be.a('string').and.not.be.empty;
      }
      req.reply({ statusCode: 200, body: { code: 200, message: 'Success', data: sampleSummary } });
    }).as('getCombinedSummary');

    cy.get('select[aria-label="Lọc theo ví"]').select('2');
    cy.wait('@getCombinedSummary');
    cy.contains('.period-tab', 'Tháng trước').click();
    cy.wait('@getCombinedSummary');

    cy.get('.income-card .summary-footnote').should('contain.text', 'Tháng trước');
    cy.get('.balance-card .summary-footnote').should('contain.text', 'Ví Vietcombank');
  });

  // =========================================================
  // NHÓM 4: TRẠNG THÁI LOADING, EMPTY STATE & LỖI API
  // =========================================================

  // TC_DB_12
  it('TC_DB_12_loading_shouldShowSkeletonsAndLoadingStatusWhileApisPending', () => {
    setupDefaultDashboardIntercepts();
    cy.intercept('GET', '**/api/v1/wallets*', {
      delay: 1500,
      statusCode: 200,
      body: { code: 200, message: 'Success', data: sampleWallets },
    }).as('getWalletsSlow');
    cy.intercept('GET', '**/api/v1/transactions/summary*', {
      delay: 1500,
      statusCode: 200,
      body: { code: 200, message: 'Success', data: sampleSummary },
    }).as('getSummarySlow');

    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        setupAuth(win);
      },
    });

    cy.get('.summary-grid').should('have.attr', 'aria-busy', 'true');
    cy.get('.summary-skeleton').should('have.length', 4);
    cy.get('.wallets-preview').should('contain.text', 'Đang tải danh sách ví...');
    cy.get('.transactions-preview').should('contain.text', 'Đang tải giao dịch gần đây...');

    cy.wait(['@getWalletsSlow', '@getSummarySlow']);
    cy.get('.summary-skeleton').should('not.exist');
  });

  // TC_DB_13
  it('TC_DB_13_emptyState_noWalletsShouldShowCreateWalletCallout', () => {
    visitDashboard({
      wallets: [],
      summary: { ...emptySummary, totalWalletBalance: 0 },
      recent: [],
    });

    cy.get('.wallets-preview')
      .should('contain.text', 'Chưa có ví nào')
      .and('contain.text', 'Tạo ví đầu tiên để bắt đầu theo dõi số dư.');
    cy.get('.wallets-preview a[href="/wallets"]').should('contain.text', 'Tạo ví mới');
  });

  // TC_DB_14
  it('TC_DB_14_emptyState_noTransactionsInPeriodShouldShowCalloutAndRecentEmpty', () => {
    visitDashboard({
      summary: emptySummary,
      recent: [],
    });

    cy.get('.period-empty-callout')
      .should('be.visible')
      .and('contain.text', 'Chưa có giao dịch thu/chi trong tháng này');
    cy.get('.period-empty-callout a[href="/transactions"]').should(
      'contain.text',
      'Mở sổ giao dịch',
    );
    cy.get('.transactions-preview .transaction-empty')
      .should('contain.text', 'Chưa có giao dịch')
      .and('contain.text', 'Chưa ghi nhận giao dịch nào phù hợp với bộ lọc hiện tại.');
  });

  // TC_DB_15
  it('TC_DB_15_errorState_overviewApiFailureShouldShowErrorBannerAndRetry', () => {
    setupDefaultDashboardIntercepts();
    let summaryCalls = 0;
    cy.intercept('GET', '**/api/v1/transactions/summary*', (req) => {
      summaryCalls += 1;
      if (summaryCalls <= 7) {
        req.reply({
          statusCode: 500,
          body: { code: 500, message: 'Không thể tải dữ liệu tổng quan tài chính.' },
        });
      } else {
        req.reply({
          statusCode: 200,
          body: { code: 200, message: 'Success', data: sampleSummary },
        });
      }
    }).as('getSummaryFailThenRecover');

    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        setupAuth(win);
      },
    });
    cy.wait('@getSummaryFailThenRecover');

    cy.get('.dashboard-error').should('be.visible').and('contain.text', 'Thử lại');
    cy.get('.dashboard-error button').click();
    cy.wait('@getSummaryFailThenRecover');

    cy.get('.dashboard-error').should('not.exist');
    cy.get('.income-card .summary-value').should('contain.text', '15.000.000');
  });

  // TC_DB_16
  it('TC_DB_16_errorState_walletsApiFailureShouldShowWalletFallbackAndRetry', () => {
    setupDefaultDashboardIntercepts();
    let walletCalls = 0;
    cy.intercept('GET', '**/api/v1/wallets*', (req) => {
      walletCalls += 1;
      if (walletCalls === 1) {
        req.reply({ statusCode: 500, body: { code: 500, message: 'Lỗi tải ví' } });
      } else {
        req.reply({ statusCode: 200, body: { code: 200, message: 'Success', data: sampleWallets } });
      }
    }).as('getWalletsFailThenOk');

    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        setupAuth(win);
      },
    });
    cy.wait('@getWalletsFailThenOk');

    cy.get('.dashboard-error').should('be.visible');
    cy.get('.wallets-preview').should('contain.text', 'Dữ liệu ví chưa thể hiển thị.');

    cy.get('.dashboard-error button').click();
    cy.wait('@getWalletsFailThenOk');
    cy.get('.dashboard-wallet-list li').should('have.length', 3);
  });

  // TC_DB_17
  it('TC_DB_17_errorState_recentTransactionsFailureShouldStillKeepKpiCardsIntact', () => {
    setupDefaultDashboardIntercepts();
    cy.intercept('GET', '**/api/v1/transactions?*', {
      statusCode: 500,
      body: { code: 500, message: 'Lỗi lịch sử giao dịch' },
    }).as('getRecentError');

    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        setupAuth(win);
      },
    });
    cy.wait(['@getSummary', '@getRecentError']);

    cy.get('.income-card .summary-value').should('contain.text', '15.000.000');
    cy.get('.transactions-preview .transaction-empty').should('contain.text', 'Chưa có giao dịch');
  });

  // =========================================================
  // NHÓM 5: DANH SÁCH VÍ, GIAO DỊCH GẦN ĐÂY, NGÂN SÁCH & BẢO MẬT
  // =========================================================

  // TC_DB_18
  it('TC_DB_18_walletsAndRecentTransactions_shouldFormatLabelsAndAmountsCorrectly', () => {
    visitDashboard();

    cy.get('.dashboard-wallet-list li').should('have.length', 3);
    cy.get('.dashboard-wallet-list').should('contain.text', 'Đang hoạt động').and('contain.text', 'Đã tạm ngưng');

    cy.get('.recent-tx-list li').should('have.length', 3);
    cy.get('.recent-tx-list li').eq(0).should('contain.text', '+15.000.000').and('contain.text', 'Lương tháng 12');
    cy.get('.recent-tx-list li').eq(1).should('contain.text', '-3.400.000').and('contain.text', 'Ăn trưa nhóm');
    cy.get('.recent-tx-list li').eq(2).should('contain.text', 'Chuyển ví').and('contain.text', '1.000.000');
  });

  // TC_DB_19
  it('TC_DB_19_budgetPreview_shouldPrioritizeExceededAndNearLimitAndCapAt3Cards', () => {
    visitDashboard({ budgets: sampleBudgets });

    cy.get('app-budget-alert-banner').should('be.visible');
    cy.get('.dashboard-budget-grid app-budget-progress-card').should('have.length', 3);
    cy.get('.dashboard-budget-grid app-budget-progress-card').eq(0).should('contain.text', 'Ăn uống');
    cy.get('.dashboard-budget-grid app-budget-progress-card').eq(1).should('contain.text', 'Di chuyển');
    cy.get('.dashboard-budget-grid').should('not.contain.text', 'Giải trí');
  });

  // TC_DB_20
  it('TC_DB_20_navigationAndAuth_linksAndUnauthenticatedRedirectShouldWork', () => {
    visitDashboard();

    cy.get('.dashboard-secondary-action').should('have.attr', 'href', '/transactions');
    cy.get('.dashboard-action').should('have.attr', 'href', '/wallets');
    cy.get('.wallets-preview a[href="/wallets"]').should('exist');
    cy.get('.transactions-preview a[href="/transactions"]').should('exist');

    cy.clearAllSessionStorage();
    cy.visit('/dashboard');
    cy.url().should('include', '/login');
  });

  // TC_DB_21
  it('TC_DB_21_responsive_mobileViewportShouldStackCardsAndShowFilters', () => {
    cy.viewport(375, 812);
    visitDashboard();

    cy.get('.summary-card').should('have.length', 4);
    cy.get('.dashboard-filter-bar').should('be.visible');
    cy.get('.summary-card')
      .eq(0)
      .then(($first) => {
        cy.get('.summary-card')
          .eq(1)
          .then(($second) => {
            expect($second[0].getBoundingClientRect().top).to.be.greaterThan(
              $first[0].getBoundingClientRect().top,
            );
          });
      });
  });
});
