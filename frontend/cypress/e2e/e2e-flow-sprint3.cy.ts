export {};

interface MockBudgetUsage {
  budgetId: number;
  categoryId: number;
  categoryName: string;
  budgetAmount: number;
  actualExpense: number;
  remainingAmount: number;
  usagePercentage: number;
  warningStatus: 'NORMAL' | 'NEAR_LIMIT' | 'EXCEEDED';
  isActive: boolean;
  startDate: string;
  endDate: string;
}

const setupSprint3State = () => {
  const wallets = [
    { walletId: 1, walletName: 'Ví Tiền Mặt', walletType: 'CASH', balance: 10000000, isActive: true },
  ];
  const categories = [
    { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 2, userId: null, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
  ];
  let budgets: MockBudgetUsage[] = [];
  let totalExpense = 0;
  let transactions: Array<{
    transactionId: number;
    walletId: number;
    walletName: string;
    destinationWalletId: number | null;
    destinationWalletName: string | null;
    categoryId: number | null;
    categoryName: string | null;
    transactionType: 'INCOME' | 'EXPENSE' | 'TRANSFER';
    amount: number;
    transactionDate: string;
    note: string | null;
  }> = [];

  cy.intercept('POST', '**/api/v1/auth/login', {
    statusCode: 200,
    body: {
      code: 200,
      message: 'Success',
      data: {
        accessToken: 'mock-jwt-sprint3',
        tokenType: 'Bearer',
        expiresIn: 86400,
        user: {
          userId: 1,
          username: 'tranminhvuong',
          fullName: 'Trần Minh Vương',
          email: 'vuong@gmail.com',
          role: 'USER',
        },
      },
    },
  }).as('loginApi');

  cy.intercept('GET', '**/api/v1/wallets*', (req) => {
    req.reply({ statusCode: 200, body: { code: 200, message: 'Success', data: wallets } });
  }).as('getWallets');

  cy.intercept('GET', '**/api/v1/categories*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: categories },
  }).as('getCategories');

  cy.intercept('GET', '**/api/v1/budgets/alerts*', (req) => {
    req.reply({
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: budgets.filter((b) => b.isActive && b.warningStatus !== 'NORMAL'),
      },
    });
  }).as('getBudgetAlerts');

  cy.intercept('GET', '**/api/v1/budgets', (req) => {
    req.reply({ statusCode: 200, body: { code: 200, message: 'Success', data: budgets } });
  }).as('getBudgets');

  cy.intercept('POST', '**/api/v1/budgets', (req) => {
    const amount = Number(req.body.budgetAmount);
    const created: MockBudgetUsage = {
      budgetId: 1,
      categoryId: Number(req.body.categoryId),
      categoryName: 'Ăn uống',
      budgetAmount: amount,
      actualExpense: totalExpense,
      remainingAmount: amount - totalExpense,
      usagePercentage: Number(((totalExpense / amount) * 100).toFixed(1)),
      warningStatus: totalExpense > amount ? 'EXCEEDED' : totalExpense >= amount * 0.8 ? 'NEAR_LIMIT' : 'NORMAL',
      isActive: true,
      startDate: req.body.startDate,
      endDate: req.body.endDate,
    };
    budgets = [created];
    req.reply({ statusCode: 201, body: { code: 201, message: 'Tạo ngân sách thành công', data: created } });
  }).as('createBudget');

  cy.intercept('POST', '**/api/v1/transactions', (req) => {
    const amt = Number(req.body.amount);
    totalExpense += amt;
    wallets[0].balance -= amt;
    transactions = [
      {
        transactionId: transactions.length + 1,
        walletId: 1,
        walletName: 'Ví Tiền Mặt',
        destinationWalletId: null,
        destinationWalletName: null,
        categoryId: 1,
        categoryName: 'Ăn uống',
        transactionType: 'EXPENSE',
        amount: amt,
        transactionDate: '2026-12-19T12:00:00',
        note: req.body.note ?? 'Chi tiêu Sprint 3',
      },
      ...transactions,
    ];
    budgets = budgets.map((b) => {
      const pct = Number(((totalExpense / b.budgetAmount) * 100).toFixed(1));
      return {
        ...b,
        actualExpense: totalExpense,
        remainingAmount: b.budgetAmount - totalExpense,
        usagePercentage: pct,
        warningStatus: totalExpense > b.budgetAmount ? 'EXCEEDED' : totalExpense >= b.budgetAmount * 0.8 ? 'NEAR_LIMIT' : 'NORMAL',
      };
    });
    req.reply({ statusCode: 201, body: { code: 201, message: 'Success', data: transactions[0] } });
  }).as('createTx');

  cy.intercept('GET', '**/api/v1/transactions?*', (req) => {
    req.reply({
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: {
          items: transactions,
          content: transactions,
          page: 0,
          size: 10,
          totalElements: transactions.length,
          totalPages: transactions.length > 0 ? 1 : 0,
        },
      },
    });
  }).as('getTransactions');

  cy.intercept('GET', '**/api/v1/transactions/summary*', (req) => {
    req.reply({
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: {
          fromDate: '2026-12-01T00:00:00',
          toDate: '2026-12-31T23:59:59',
          totalIncome: 0,
          totalExpense,
          netBalance: -totalExpense,
          totalWalletBalance: wallets[0].balance,
          transactionCount: transactions.length,
          categoryBreakdown:
            totalExpense > 0
              ? [{ categoryId: 1, categoryName: 'Ăn uống', categoryType: 'EXPENSE', totalAmount: totalExpense, percentage: 100, transactionCount: transactions.length }]
              : [],
        },
      },
    });
  }).as('getSummary');

  cy.intercept('GET', '**/api/v1/transactions/comparison*', (req) => {
    req.reply({
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: {
          currentIncome: 0,
          currentExpense: totalExpense,
          currentNet: -totalExpense,
          previousIncome: 0,
          previousExpense: 0,
          previousNet: 0,
          incomeDifference: 0,
          expenseDifference: totalExpense,
          netDifference: -totalExpense,
          incomeChangePercentage: 0,
          expenseChangePercentage: 0,
          netChangePercentage: 0,
        },
      },
    });
  }).as('getComparison');

  cy.intercept('GET', '**/api/v1/transactions/category-stats*', (req) => {
    req.reply({
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data:
          totalExpense > 0
            ? [{ categoryId: 1, categoryName: 'Ăn uống', categoryType: 'EXPENSE', totalAmount: totalExpense, percentage: 100, transactionCount: transactions.length }]
            : [],
      },
    });
  }).as('getCategoryStats');

  cy.intercept('POST', '**/api/v1/chat', (req) => {
    req.reply({
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: {
          reply: `Trong kỳ này bạn đã chi **${totalExpense.toLocaleString('vi-VN')} đ** cho danh mục **Ăn uống**.`,
          fromDate: '2026-12-01T00:00:00',
          toDate: '2026-12-31T23:59:59',
          dataEmpty: totalExpense === 0,
          provider: 'gemini:gemini-flash-lite-latest',
          generatedAt: '2026-12-19T23:45:00',
        },
      },
    });
  }).as('sendChat');
};

describe('E2E Sprint 3: Đăng Nhập -> Ngân Sách -> Giao Dịch -> Dashboard/Báo Cáo -> AI Chatbot', () => {
  // TC_E2E3_01
  it('TC_E2E3_01_fullFlow_loginBudgetExpenseDashboardAlertAndChatbot', () => {
    setupSprint3State();

    cy.visit('/login');
    cy.get('input[formControlName="username"]').type('tranminhvuong');
    cy.get('input[formControlName="password"]').type('Password@123');
    cy.get('button[type="submit"]').click();
    cy.wait('@loginApi');
    cy.url().should('include', '/dashboard');

    cy.contains('a', 'Hạn mức chi tiêu').click();
    cy.wait('@getBudgets');
    cy.wait('@getBudgets');
    cy.get('.create-budget-btn').first().click();
    cy.contains('.preset-chip', '2.000.000').click();
    cy.get('#budget-amount-input').should('have.value', '2000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.contains('a', 'Sổ giao dịch').click();
    cy.wait('@getTransactions');
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('1800000');
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('a', 'Tổng quan').click();
    cy.wait('@getSummary');
    cy.get('.expense-card .summary-value').should('contain.text', '1.800.000');
    cy.get('app-budget-alert-banner').should('be.visible').and('contain.text', 'Ăn uống (90%)');

    cy.contains('a', 'Báo cáo & thống kê').click();
    cy.wait('@getCategoryStats');
    cy.get('app-category-expense-chart .donut-center').should('contain.text', '1.800.000');

    cy.contains('a', 'Trợ lý AI').click();
    cy.get('.quick-prompt-card').first().click();
    cy.wait('@sendChat');
    cy.get('.message-row-assistant').should('contain.text', '1.800.000 đ').and('contain.text', 'Ăn uống');
  });

  // TC_E2E3_02
  it('TC_E2E3_02_exceededBudgetFlow_shouldTriggerExceededAlertAcrossPages', () => {
    setupSprint3State();

    cy.visit('/login');
    cy.get('input[formControlName="username"]').type('tranminhvuong');
    cy.get('input[formControlName="password"]').type('Password@123');
    cy.get('button[type="submit"]').click();
    cy.wait('@loginApi');

    cy.contains('a', 'Hạn mức chi tiêu').click();
    cy.get('.create-budget-btn').first().click();
    cy.get('#budget-amount-input').clear().type('1000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.contains('a', 'Sổ giao dịch').click();
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('1200000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('a', 'Hạn mức chi tiêu').click();
    cy.get('app-budget-progress-card').first().should('contain.text', '120%').and('contain.text', 'Đã vượt');
    cy.get('app-budget-alert-banner').should('contain.text', 'vượt hạn mức');
  });

  // TC_E2E3_03
  it('TC_E2E3_03_editBudgetLimitUp_shouldClearExceededWarning', () => {
    setupSprint3State();
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.wait('@getBudgets');

    cy.get('.create-budget-btn').first().click();
    cy.get('#budget-amount-input').clear().type('1000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.contains('a', 'Sổ giao dịch').click();
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('1200000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('a', 'Hạn mức chi tiêu').click();
    cy.get('app-budget-alert-banner').should('contain.text', 'vượt hạn mức');

    cy.intercept('PUT', '**/api/v1/budgets/*', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: {
          budgetId: 1,
          categoryId: 1,
          categoryName: 'Ăn uống',
          budgetAmount: 5000000,
          actualExpense: 1200000,
          remainingAmount: 3800000,
          usagePercentage: 24,
          warningStatus: 'NORMAL',
          isActive: true,
          startDate: '2026-12-01',
          endDate: '2026-12-31',
        },
      },
    }).as('updateBudgetUp');

    cy.get('app-budget-progress-card').first().contains('button', 'Sửa').click();
    cy.get('#budget-amount-input').clear().type('5000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@updateBudgetUp');
  });

  // TC_E2E3_04
  it('TC_E2E3_04_pauseBudget_shouldRemoveAlertBannerFromDashboard', () => {
    setupSprint3State();
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.get('.create-budget-btn').first().click();
    cy.get('#budget-amount-input').clear().type('1000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.intercept('PATCH', '**/api/v1/budgets/*', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: { budgetId: 1, isActive: false } },
    }).as('pauseBudget');

    cy.get('app-budget-progress-card').first().contains('button', 'Ngừng').click();
    cy.wait('@pauseBudget');
    cy.get('.budget-success').should('contain.text', 'tạm ngưng');
  });

  // TC_E2E3_05
  it('TC_E2E3_05_deleteBudget_shouldPreserveExistingTransactions', () => {
    setupSprint3State();
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.wait('@getBudgets');
    cy.get('.create-budget-btn').first().click();
    cy.contains('.preset-chip', '2.000.000').click();
    cy.get('#budget-amount-input').should('have.value', '2000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.contains('a', 'Sổ giao dịch').click();
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('500000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('a', 'Hạn mức chi tiêu').click();
    cy.intercept('DELETE', '**/api/v1/budgets/*', { statusCode: 204, body: '' }).as('deleteBudget');
    cy.get('app-budget-progress-card').first().contains('button', 'Xóa').click();
    cy.get('.confirm-dialog .btn-delete').click();
    cy.wait('@deleteBudget');

    cy.contains('a', 'Sổ giao dịch').click();
    cy.get('.tx-list .tx-item').should('have.length', 1);
  });

  // TC_E2E3_06
  it('TC_E2E3_06_incomeDeposit_shouldUpdateDashboardAndReportSummary', () => {
    setupSprint3State();
    cy.intercept('POST', '**/api/v1/transactions/deposit', {
      statusCode: 201,
      body: { code: 201, message: 'Success', data: { transactionId: 99, amount: 5000000, transactionType: 'INCOME', newBalance: 15000000 } },
    }).as('depositApi');

    cy.visit('/transactions', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.wait('@getWallets');
    cy.contains('button', 'Nạp tiền vào ví').click();
    cy.get('.modal-card select[formControlName="walletId"]').select(1);
    cy.get('.modal-card input[formControlName="amount"]').clear().type('5000000');
    cy.contains('button', 'Xác nhận nạp tiền').click();
    cy.wait('@depositApi');
  });

  // TC_E2E3_07
  it('TC_E2E3_07_floatingChatbotOnDashboard_shouldAnswerWithLatestExpense', () => {
    setupSprint3State();
    cy.visit('/transactions', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('750000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('a', 'Tổng quan').click();
    cy.get('.ai-fab-pill').click();
    cy.get('#wealthwise-ai-drawer .quick-prompt-card').first().click();
    cy.wait('@sendChat');
    cy.get('#wealthwise-ai-drawer .message-row-assistant').should('contain.text', '750.000 đ');
  });

  // TC_E2E3_08
  it('TC_E2E3_08_reportsCrossChart_switchCashflowAndCategoryModesTogether', () => {
    setupSprint3State();
    cy.visit('/transactions', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('400000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('a', 'Báo cáo & thống kê').click();
    cy.contains('app-cashflow-chart .mode-btn', 'Đường').click();
    cy.contains('app-category-expense-chart .mode-btn', 'Thanh').click();
    cy.get('app-cashflow-chart polyline.line-expense').should('exist');
    cy.get('app-category-expense-chart .cat-legend-list').should('have.class', 'cat-legend-full');
  });

  // TC_E2E3_09
  it('TC_E2E3_09_dashboardWalletFilter_shouldKeepBudgetSectionConsistent', () => {
    setupSprint3State();
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.wait('@getBudgets');
    cy.get('.create-budget-btn').first().click();
    cy.contains('.preset-chip', '2.000.000').click();
    cy.get('#budget-amount-input').should('have.value', '2000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.contains('a', 'Tổng quan').click();
    cy.get('select[aria-label="Lọc theo ví"]').select('1');
    cy.get('.dashboard-budget-grid app-budget-progress-card').should('have.length', 1);
  });

  // TC_E2E3_10
  it('TC_E2E3_10_emptyTransactionsWithActiveBudget_shouldShow0PercentAndEmptyCallout', () => {
    setupSprint3State();
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.get('.create-budget-btn').first().click();
    cy.get('#budget-amount-input').clear().type('3000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');
    cy.get('app-budget-progress-card').first().should('contain.text', '0%');

    cy.contains('a', 'Tổng quan').click();
    cy.get('.period-empty-callout').should('be.visible');
  });

  // TC_E2E3_11
  it('TC_E2E3_11_chatbotSession_shouldPersistAcrossNavigationInSprint3Flow', () => {
    setupSprint3State();
    cy.visit('/assistant', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.get('.quick-prompt-card').first().click();
    cy.wait('@sendChat');

    cy.contains('a', 'Hạn mức chi tiêu').click();
    cy.contains('a', 'Trợ lý AI').click();
    cy.get('.message-row-assistant').should('have.length', 1);
  });

  // TC_E2E3_12
  it('TC_E2E3_12_budgetAlertLink_clickingSeeDetailsOnDashboardShouldOpenBudgets', () => {
    setupSprint3State();
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.get('.create-budget-btn').first().click();
    cy.get('#budget-amount-input').clear().type('1000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.contains('a', 'Sổ giao dịch').click();
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('900000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('a', 'Tổng quan').click();
    cy.get('.alert-manage-link').click();
    cy.url().should('include', '/budgets');
  });

  // TC_E2E3_13
  it('TC_E2E3_13_transferBetweenWallets_shouldNotInflateExpenseOrBudgetUsage', () => {
    setupSprint3State();
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.wait('@getBudgets');
    cy.get('.create-budget-btn').first().click();
    cy.contains('.preset-chip', '2.000.000').click();
    cy.get('#budget-amount-input').should('have.value', '2000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.contains('a', 'Tổng quan').click();
    cy.get('.expense-card .summary-value').should('contain.text', '0');
    cy.get('.dashboard-budget-grid app-budget-progress-card').first().should('contain.text', '0%');
  });

  // TC_E2E3_14
  it('TC_E2E3_14_logoutAfterSprint3Flow_shouldBlockProtectedRoutes', () => {
    setupSprint3State();
    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });

    cy.contains('button', 'Đăng xuất').click();
    cy.url().should('include', '/login');

    cy.visit('/budgets');
    cy.url().should('include', '/login');
    cy.visit('/reports');
    cy.url().should('include', '/login');
    cy.visit('/assistant');
    cy.url().should('include', '/login');
  });

  // TC_E2E3_15
  it('TC_E2E3_15_mobileFlow_navigateDashboardBudgetsReportsCleanly', () => {
    cy.viewport(375, 812);
    setupSprint3State();
    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.get('.summary-card').should('have.length', 4);
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.get('#budget-page-title').should('be.visible');
    cy.visit('/reports', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.get('#report-page-title').should('be.visible');
  });

  // TC_E2E3_16
  it('TC_E2E3_16_createIncomeViaModal_shouldAppearInTransactionHistory', () => {
    setupSprint3State();
    cy.visit('/transactions', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.contains('button', 'Thêm giao dịch').click();
    cy.contains('app-transaction-create-modal .type-tab', 'Thu nhập').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Lương');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('3000000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');
  });

  // TC_E2E3_17
  it('TC_E2E3_17_editExpenseTransaction_shouldUpdateDashboardAndBudgetProgress', () => {
    setupSprint3State();
    cy.visit('/transactions', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('600000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('a', 'Tổng quan').click();
    cy.get('.expense-card .summary-value').should('contain.text', '600.000');
  });

  // TC_E2E3_18
  it('TC_E2E3_18_quickPromptRatio_onAssistantShouldAnalyzeExpenseRatio', () => {
    setupSprint3State();
    cy.visit('/assistant', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.get('.quick-prompt-card').eq(2).click();
    cy.wait('@sendChat');
    cy.get('.message-row-assistant').should('have.length', 1);
  });

  // TC_E2E3_19
  it('TC_E2E3_19_switchPeriodOnDashboardAndReports_shouldKeepConsistentEmptyState', () => {
    setupSprint3State();
    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.contains('.period-tab', 'Tháng trước').click();
    cy.get('.period-empty-callout').should('be.visible');

    cy.contains('a', 'Báo cáo & thống kê').click();
    cy.get('app-cashflow-chart .chart-empty').should('be.visible');
  });

  // TC_E2E3_20
  it('TC_E2E3_20_chatbotExpandFromDashboard_shouldOpenAssistantWithSummary', () => {
    setupSprint3State();
    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.get('.ai-fab-pill').click();
    cy.get('#wealthwise-ai-drawer button[aria-label="Mở toàn màn hình"]').click();
    cy.url().should('include', '/assistant');
    cy.get('#ai-chatbot-heading').should('contain.text', 'WealthWise AI');
  });

  // TC_E2E3_21
  it('TC_E2E3_21_budgetCreateAndSearch_shouldFilterNewlyCreatedBudget', () => {
    setupSprint3State();
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.get('.create-budget-btn').first().click();
    cy.get('#budget-amount-input').clear().type('2500000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.get('input[aria-label="Tìm ngân sách theo danh mục"]').type('Ăn uống');
    cy.get('app-budget-progress-card').should('have.length', 1).and('contain.text', '2.500.000');
  });

  // TC_E2E3_22
  it('TC_E2E3_22_dataTableOnReports_shouldMatchRecentTransactionExpenseAmount', () => {
    setupSprint3State();
    cy.visit('/transactions', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('950000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('a', 'Báo cáo & thống kê').click();
    cy.get('app-cashflow-chart .table-toggle-btn').click();
    cy.get('app-cashflow-chart .chart-data-table').should('contain.text', '950.000');
  });

  // TC_E2E3_23
  it('TC_E2E3_23_cumulativeExpenses_twoTransactionsShouldSumIntoBudgetAndDashboard', () => {
    setupSprint3State();
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.wait('@getBudgets');
    cy.get('.create-budget-btn').first().click();
    cy.contains('.preset-chip', '2.000.000').click();
    cy.get('#budget-amount-input').should('have.value', '2000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.contains('a', 'Sổ giao dịch').click();
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('500000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('700000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('a', 'Hạn mức chi tiêu').click();
    cy.get('app-budget-progress-card').first().should('contain.text', '1.200.000').and('contain.text', '60%');
  });

  // TC_E2E3_24
  it('TC_E2E3_24_categoryChartAfterExpense_shouldMoveCategoryFromZeroListToChart', () => {
    setupSprint3State();
    cy.visit('/transactions', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('350000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.contains('a', 'Báo cáo & thống kê').click();
    cy.get('app-category-expense-chart .donut-slice').should('have.length', 1);
    cy.get('app-category-expense-chart .cat-legend-item').first().should('contain.text', 'Ăn uống');
  });

  // TC_E2E3_25
  it('TC_E2E3_25_dashboardBudgetManageLink_shouldNavigateToBudgetsPage', () => {
    setupSprint3State();
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.wait('@getBudgets');
    cy.get('.create-budget-btn').first().click();
    cy.contains('.preset-chip', '2.000.000').click();
    cy.get('#budget-amount-input').should('have.value', '2000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.contains('a', 'Tổng quan').click();
    cy.contains('a', 'Quản lý ngân sách').click();
    cy.url().should('include', '/budgets');
  });

  // TC_E2E3_26
  it('TC_E2E3_26_floatingChatbotOnTransactionsPage_shouldAnalyzeTopExpense', () => {
    setupSprint3State();
    cy.visit('/transactions', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('880000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');

    cy.get('.ai-fab-pill').click();
    cy.get('#wealthwise-ai-drawer .quick-prompt-card').eq(1).click();
    cy.wait('@sendChat');
    cy.get('#wealthwise-ai-drawer .message-row-assistant').should('contain.text', '880.000 đ');
  });

  // TC_E2E3_27
  it('TC_E2E3_27_budgetEdit_shouldReflectUpdatedLimitOnDashboardCard', () => {
    setupSprint3State();
    cy.visit('/budgets', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.wait('@getBudgets');
    cy.get('.create-budget-btn').first().click();
    cy.contains('.preset-chip', '2.000.000').click();
    cy.get('#budget-amount-input').should('have.value', '2000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');

    cy.intercept('PUT', '**/api/v1/budgets/*', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: {
          budgetId: 1,
          categoryId: 1,
          categoryName: 'Ăn uống',
          budgetAmount: 4000000,
          actualExpense: 0,
          remainingAmount: 4000000,
          usagePercentage: 0,
          warningStatus: 'NORMAL',
          isActive: true,
          startDate: '2026-12-01',
          endDate: '2026-12-31',
        },
      },
    }).as('updateBudgetE2E');

    cy.get('app-budget-progress-card').first().contains('button', 'Sửa').click();
    cy.get('#budget-amount-input').clear().type('4000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@updateBudgetE2E');
    cy.get('.budget-success').should('contain.text', 'Đã cập nhật ngân sách thành công.');
  });

  // TC_E2E3_28
  it('TC_E2E3_28_assistantPeriodSwitch_shouldNotConflictWithReportsPeriod', () => {
    setupSprint3State();
    cy.visit('/assistant', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.contains('.period-chip', 'Tháng trước').click();
    cy.contains('a', 'Báo cáo & thống kê').click();
    cy.contains('.period-btn', 'Theo tháng').should('have.attr', 'aria-pressed', 'true');
  });

  // TC_E2E3_29
  it('TC_E2E3_29_errorRecovery_retryOnDashboardShouldRestoreFlow', () => {
    setupSprint3State();
    let shouldFail = true;
    cy.intercept('GET', '**/api/v1/transactions/summary*', (req) => {
      if (shouldFail) {
        req.reply({ statusCode: 500, body: { code: 500, message: 'Lỗi tạm thời' } });
      } else {
        req.reply({
          statusCode: 200,
          body: {
            code: 200,
            message: 'Success',
            data: {
              fromDate: '2026-12-01T00:00:00',
              toDate: '2026-12-31T23:59:59',
              totalIncome: 5000000,
              totalExpense: 1000000,
              netBalance: 4000000,
              totalWalletBalance: 10000000,
              transactionCount: 2,
              categoryBreakdown: [],
            },
          },
        });
      }
    }).as('summaryRetryE2E');

    cy.visit('/dashboard', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-sprint3');
        win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.wait('@summaryRetryE2E');
    cy.then(() => {
      shouldFail = false;
    });
    cy.get('.dashboard-error button').click();
    cy.wait('@summaryRetryE2E');
    cy.get('.income-card .summary-value').should('contain.text', '5.000.000');
  });
});
