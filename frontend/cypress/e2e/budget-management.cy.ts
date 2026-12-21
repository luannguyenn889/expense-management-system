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

const sampleCategories = [
  { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
  { categoryId: 2, userId: null, categoryName: 'Di chuyển', categoryType: 'EXPENSE', isActive: true },
  { categoryId: 3, userId: 1, categoryName: 'Mua sắm', categoryType: 'EXPENSE', isActive: true },
  { categoryId: 4, userId: 1, categoryName: 'Giải trí', categoryType: 'EXPENSE', isActive: true },
];

const initialBudgets: MockBudgetUsage[] = [
  {
    budgetId: 10,
    categoryId: 1,
    categoryName: 'Ăn uống',
    budgetAmount: 3000000,
    actualExpense: 3300000,
    remainingAmount: -300000,
    usagePercentage: 110,
    warningStatus: 'EXCEEDED',
    isActive: true,
    startDate: '2026-12-01',
    endDate: '2026-12-31',
  },
  {
    budgetId: 11,
    categoryId: 2,
    categoryName: 'Di chuyển',
    budgetAmount: 2000000,
    actualExpense: 1700000,
    remainingAmount: 300000,
    usagePercentage: 85,
    warningStatus: 'NEAR_LIMIT',
    isActive: true,
    startDate: '2026-12-01',
    endDate: '2026-12-31',
  },
  {
    budgetId: 12,
    categoryId: 3,
    categoryName: 'Mua sắm',
    budgetAmount: 4000000,
    actualExpense: 1000000,
    remainingAmount: 3000000,
    usagePercentage: 25,
    warningStatus: 'NORMAL',
    isActive: true,
    startDate: '2026-12-01',
    endDate: '2026-12-31',
  },
  {
    budgetId: 13,
    categoryId: 4,
    categoryName: 'Giải trí',
    budgetAmount: 1500000,
    actualExpense: 200000,
    remainingAmount: 1300000,
    usagePercentage: 13.3,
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

const setupBudgetIntercepts = (options?: {
  budgets?: MockBudgetUsage[];
  categories?: typeof sampleCategories;
  delayMs?: number;
  failLoad?: boolean;
}) => {
  let stateBudgets = (options?.budgets ?? initialBudgets).map((item) => ({ ...item }));
  const categories = options?.categories ?? sampleCategories;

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
        data: stateBudgets.filter((b) => b.isActive && b.warningStatus !== 'NORMAL'),
      },
    });
  }).as('getBudgetAlerts');

  cy.intercept('GET', '**/api/v1/budgets', (req) => {
    if (options?.failLoad) {
      req.reply({
        delay: options?.delayMs ?? 0,
        statusCode: 500,
        body: { code: 500, message: 'Không thể tải danh sách ngân sách.' },
      });
      return;
    }
    req.reply({
      delay: options?.delayMs ?? 0,
      statusCode: 200,
      body: { code: 200, message: 'Success', data: stateBudgets },
    });
  }).as('getBudgets');

  cy.intercept('POST', '**/api/v1/budgets', (req) => {
    const cat = categories.find((c) => c.categoryId === Number(req.body.categoryId));
    const created: MockBudgetUsage = {
      budgetId: 99,
      categoryId: Number(req.body.categoryId),
      categoryName: cat?.categoryName ?? 'Danh mục mới',
      budgetAmount: Number(req.body.budgetAmount),
      actualExpense: 0,
      remainingAmount: Number(req.body.budgetAmount),
      usagePercentage: 0,
      warningStatus: 'NORMAL',
      isActive: true,
      startDate: req.body.startDate,
      endDate: req.body.endDate,
    };
    stateBudgets = [...stateBudgets, created];
    req.reply({ statusCode: 201, body: { code: 201, message: 'Tạo ngân sách thành công', data: created } });
  }).as('createBudget');

  cy.intercept('PUT', '**/api/v1/budgets/*', (req) => {
    const id = Number(req.url.split('/').pop());
    stateBudgets = stateBudgets.map((b) =>
      b.budgetId === id
        ? {
            ...b,
            categoryId: Number(req.body.categoryId),
            budgetAmount: Number(req.body.budgetAmount),
            startDate: req.body.startDate,
            endDate: req.body.endDate,
          }
        : b,
    );
    const updated = stateBudgets.find((b) => b.budgetId === id);
    req.reply({ statusCode: 200, body: { code: 200, message: 'Success', data: updated } });
  }).as('updateBudget');

  cy.intercept('PATCH', '**/api/v1/budgets/*', (req) => {
    const id = Number(req.url.split('/').pop());
    stateBudgets = stateBudgets.map((b) =>
      b.budgetId === id ? { ...b, isActive: Boolean(req.body.isActive) } : b,
    );
    const updated = stateBudgets.find((b) => b.budgetId === id);
    req.reply({ statusCode: 200, body: { code: 200, message: 'Success', data: updated } });
  }).as('toggleBudgetStatus');

  cy.intercept('DELETE', '**/api/v1/budgets/*', (req) => {
    const id = Number(req.url.split('/').pop());
    stateBudgets = stateBudgets.filter((b) => b.budgetId !== id);
    req.reply({ statusCode: 204, body: '' });
  }).as('deleteBudget');
};

const visitBudgets = (options?: Parameters<typeof setupBudgetIntercepts>[0]) => {
  setupBudgetIntercepts(options);
  cy.visit('/budgets', {
    onBeforeLoad(win) {
      setupAuth(win);
    },
  });
  if (!options?.delayMs && !options?.failLoad) {
    cy.wait(['@getBudgets', '@getCategories'], { timeout: 15000 });
  }
};

describe('CNTT46-77/78: E2E Automation Test - Quản Lý, Tiến Độ & Cảnh Báo Ngân Sách', () => {
  // =========================================================
  // NHÓM 1: DANH SÁCH, TỔNG HẠN MỨC, BỘ LỌC & TÌM KIẾM
  // =========================================================

  // TC_BG_01
  it('TC_BG_01_list_shouldRenderCardsTotalActiveAmountAndAlertBanner', () => {
    visitBudgets();

    cy.get('#budget-page-title').should('contain.text', 'Quản lý hạn mức ngân sách');
    cy.get('app-budget-progress-card').should('have.length', 4);
    cy.get('.total-active-pill').should('contain.text', '9.000.000');
    cy.get('app-budget-alert-banner').should('be.visible');
  });

  // TC_BG_02
  it('TC_BG_02_statusFilter_shouldFilterAllActiveAndInactiveBudgets', () => {
    visitBudgets();

    cy.contains('.status-pill', 'Đang áp dụng').click();
    cy.get('app-budget-progress-card').should('have.length', 3);

    cy.contains('.status-pill', 'Tạm ngưng').click();
    cy.get('app-budget-progress-card').should('have.length', 1).and('contain.text', 'Giải trí');

    cy.contains('.status-pill', 'Tất cả').click();
    cy.get('app-budget-progress-card').should('have.length', 4);
  });

  // TC_BG_03
  it('TC_BG_03_searchFilter_shouldFilterByCategoryNameAndShowEmptyWhenNoMatch', () => {
    visitBudgets();

    cy.get('input[aria-label="Tìm ngân sách theo danh mục"]').type('ăn uống');
    cy.get('app-budget-progress-card').should('have.length', 1).and('contain.text', 'Ăn uống');

    cy.get('input[aria-label="Tìm ngân sách theo danh mục"]').clear().type('không tồn tại');
    cy.get('app-budget-progress-card').should('not.exist');
    cy.get('.budget-empty').should('contain.text', 'Không tìm thấy ngân sách phù hợp');
  });

  // =========================================================
  // NHÓM 2: TIẾN ĐỘ SỬ DỤNG & CẢNH BÁO NGƯỠNG
  // =========================================================

  // TC_BG_04
  it('TC_BG_04_progressCard_shouldShowNormalNearLimitExceededAndInactiveBadges', () => {
    visitBudgets();

    cy.get('app-budget-progress-card').eq(0).should('contain.text', '110%').and('contain.text', 'Đã vượt');
    cy.get('app-budget-progress-card').eq(1).should('contain.text', '85%').and('contain.text', 'Còn lại');
    cy.get('app-budget-progress-card').eq(2).should('contain.text', '25%');
    cy.get('app-budget-progress-card').eq(3).should('contain.text', 'Tạm ngưng');
  });

  // TC_BG_05
  it('TC_BG_05_progressBar_shouldExposeAriaValueNowAndClampWidthAt100', () => {
    visitBudgets();

    cy.get('app-budget-progress-card').eq(0).find('.progress-track').should('have.attr', 'aria-valuenow', '110');
    cy.get('app-budget-progress-card').eq(0).find('.progress-fill').should('have.attr', 'style').and('include', '100%');
  });

  // TC_BG_06
  it('TC_BG_06_alertBanner_shouldSummarizeExceededAndNearLimitCounts', () => {
    visitBudgets();

    cy.get('app-budget-alert-banner')
      .should('contain.text', '1 ngân sách vượt hạn mức')
      .and('contain.text', '1 ngân sách gần đạt ngưỡng')
      .and('contain.text', 'Ăn uống (110%)')
      .and('contain.text', 'Di chuyển (85%)');
  });

  // =========================================================
  // NHÓM 3: TẠO NGÂN SÁCH & VALIDATION FORM
  // =========================================================

  // TC_BG_07
  it('TC_BG_07_createBudget_validFormWithPresetChipShouldCreateAndReload', () => {
    visitBudgets();

    cy.get('.create-budget-btn').first().click();
    cy.get('#budget-form-title').should('contain.text', 'Thiết lập ngân sách mới');

    cy.get('app-budget-form select[formControlName="categoryId"]').select('Giải trí');
    cy.contains('.preset-chip', '2.000.000').click();
    cy.get('#budget-amount-input').should('have.value', '2000000');

    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createBudget');
    cy.wait('@getBudgets');

    cy.get('.budget-success').should('contain.text', 'Đã thiết lập ngân sách mới.');
    cy.get('app-budget-progress-card').should('have.length', 5);
  });

  // TC_BG_08
  it('TC_BG_08_createBudget_invalidZeroOrNegativeAmountShouldShowValidationError', () => {
    visitBudgets();

    cy.get('.create-budget-btn').first().click();
    cy.get('#budget-amount-input').clear().type('-100').blur();

    cy.get('.field-error').should(
      'contain.text',
      'Hạn mức phải lớn hơn 0 và không vượt quá giới hạn cho phép.',
    );
    cy.get('@createBudget.all').should('have.length', 0);
  });

  // TC_BG_09
  it('TC_BG_09_createBudget_endDateBeforeStartDateShouldShowDateRangeError', () => {
    visitBudgets();

    cy.get('.create-budget-btn').first().click();
    cy.get('app-budget-form input[formControlName="startDate"]').clear().type('2026-12-20');
    cy.get('app-budget-form input[formControlName="endDate"]').clear().type('2026-12-05').blur();
    cy.get('app-budget-form button[type="submit"]').click();

    cy.get('app-budget-form').should(
      'contain.text',
      'Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.',
    );
  });

  // TC_BG_10
  it('TC_BG_10_createBudget_duplicateConflict409ShouldShowErrorInsideModal', () => {
    visitBudgets();
    cy.intercept('POST', '**/api/v1/budgets', {
      statusCode: 409,
      body: { code: 409, message: 'Danh mục này đã có ngân sách trong khoảng thời gian đã chọn.' },
    }).as('createConflict');

    cy.get('.create-budget-btn').first().click();
    cy.get('#budget-amount-input').clear().type('5000000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@createConflict');

    cy.get('.form-error-banner').should(
      'contain.text',
      'Danh mục này đã có ngân sách trong khoảng thời gian đã chọn.',
    );
  });

  // TC_BG_11
  it('TC_BG_11_createBudget_noExpenseCategoriesShouldDisableSubmitButton', () => {
    visitBudgets({ categories: [] });

    cy.get('.create-budget-btn').first().click();
    cy.get('app-budget-form button[type="submit"]').should('be.disabled');
  });

  // TC_BG_12
  it('TC_BG_12_formDiscardConfirm_dirtyFormShouldPromptBeforeClosing', () => {
    visitBudgets();

    cy.get('.create-budget-btn').first().click();
    cy.get('#budget-amount-input').clear().type('2500000');
    cy.get('.modal-close-btn').click();

    cy.get('.discard-banner').should('be.visible');
    cy.get('.btn-keep').click();
    cy.get('.discard-banner').should('not.exist');
    cy.get('#budget-form-title').should('be.visible');

    cy.get('.modal-close-btn').click();
    cy.get('.btn-discard').click();
    cy.get('app-budget-form').should('not.exist');
  });

  // =========================================================
  // NHÓM 4: CẬP NHẬT, NGỪNG/BẬT LẠI & XÓA NGÂN SÁCH
  // =========================================================

  // TC_BG_13
  it('TC_BG_13_editBudget_shouldUpdateLimitAndShowSuccessMessage', () => {
    visitBudgets();

    cy.get('app-budget-progress-card').eq(2).contains('button', 'Sửa').click();
    cy.get('#budget-form-title').should('contain.text', 'Cập nhật ngân sách');
    cy.get('#budget-amount-input').clear().type('6000000');
    cy.get('app-budget-form button[type="submit"]').click();

    cy.wait('@updateBudget');
    cy.wait('@getBudgets');
    cy.get('.budget-success').should('contain.text', 'Đã cập nhật ngân sách thành công.');
  });

  // TC_BG_14
  it('TC_BG_14_toggleStatus_pauseAndResumeShouldUpdateBadgeAndTotalActiveAmount', () => {
    visitBudgets();

    cy.get('app-budget-progress-card').eq(2).contains('button', 'Ngừng').click();
    cy.wait('@toggleBudgetStatus').its('request.body').should('deep.equal', { isActive: false });
    cy.wait('@getBudgets');

    cy.get('.total-active-pill').should('contain.text', '5.000.000');
    cy.get('app-budget-progress-card').eq(2).should('contain.text', 'Tạm ngưng').and('contain.text', 'Bật lại');

    cy.get('app-budget-progress-card').eq(2).contains('button', 'Bật lại').click();
    cy.wait('@toggleBudgetStatus').its('request.body').should('deep.equal', { isActive: true });
    cy.wait('@getBudgets');
    cy.get('.total-active-pill').should('contain.text', '9.000.000');
  });

  // TC_BG_15
  it('TC_BG_15_deleteBudget_cancelShouldKeepBudgetWhileConfirmShouldRemoveIt', () => {
    visitBudgets();

    cy.get('app-budget-progress-card').eq(3).contains('button', 'Xóa').click();
    cy.get('#delete-budget-title').should('contain.text', 'Xóa ngân sách "Giải trí"?');

    cy.get('.confirm-dialog .btn-cancel').click();
    cy.get('.confirm-dialog').should('not.exist');
    cy.get('app-budget-progress-card').should('have.length', 4);

    cy.get('app-budget-progress-card').eq(3).contains('button', 'Xóa').click();
    cy.get('.confirm-dialog .btn-delete').click();
    cy.wait('@deleteBudget');
    cy.wait('@getBudgets');
    cy.get('app-budget-progress-card').should('have.length', 3);
  });

  // =========================================================
  // NHÓM 5: LOADING, EMPTY STATE, LỖI API, BẢO MẬT & RESPONSIVE
  // =========================================================

  // TC_BG_16
  it('TC_BG_16_loading_shouldShow3BudgetSkeletonsWhilePending', () => {
    visitBudgets({ delayMs: 1500 });

    cy.get('.budget-skeleton').should('have.length', 3);
    cy.wait('@getBudgets');
    cy.get('.budget-skeleton').should('not.exist');
  });

  // TC_BG_17
  it('TC_BG_17_emptyState_noBudgetsShouldShowOnboardingAndCreateButton', () => {
    visitBudgets({ budgets: [] });

    cy.get('.budget-empty')
      .should('contain.text', 'Bạn chưa thiết lập ngân sách nào')
      .and('contain.text', 'Thiết lập ngân sách đầu tiên');
  });

  // TC_BG_18
  it('TC_BG_18_errorState_loadFailureShouldShowRetryAndRecover', () => {
    visitBudgets({ failLoad: true });
    cy.wait('@getBudgets');

    cy.get('.budget-error').should('be.visible').and('contain.text', 'Thử lại');

    setupBudgetIntercepts();
    cy.get('.budget-error button').click();
    cy.wait('@getBudgets');
    cy.get('.budget-error').should('not.exist');
    cy.get('app-budget-progress-card').should('have.length', 4);
  });

  // TC_BG_19
  it('TC_BG_19_budgetAlertSync_afterExpenseTransactionAlertsShouldUpdate', () => {
    let txPosted = false;
    setupBudgetIntercepts();
    cy.intercept('GET', '**/api/v1/wallets*', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: [{ walletId: 1, walletName: 'Ví Tiền Mặt', walletType: 'CASH', balance: 5000000, isActive: true }],
      },
    }).as('getWallets');
    cy.intercept('GET', '**/api/v1/transactions?*', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: { items: [], content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 } },
    }).as('getTx');
    cy.intercept('POST', '**/api/v1/transactions', (req) => {
      txPosted = true;
      req.reply({
        statusCode: 201,
        body: { code: 201, message: 'Success', data: { transactionId: 501, ...req.body } },
      });
    }).as('createExpenseTx');
    cy.intercept('GET', '**/api/v1/budgets', (req) => {
      const updated = initialBudgets.map((b) =>
        b.budgetId === 12 && txPosted
          ? {
              ...b,
              actualExpense: 3600000,
              remainingAmount: 400000,
              usagePercentage: 90,
              warningStatus: 'NEAR_LIMIT' as const,
            }
          : b,
      );
      req.reply({ statusCode: 200, body: { code: 200, message: 'Success', data: updated } });
    }).as('getBudgetsSynced');

    cy.visit('/transactions', {
      onBeforeLoad(win) {
        setupAuth(win);
      },
    });
    cy.wait(['@getWallets', '@getTx']);

    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('2600000');
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Mua sắm');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createExpenseTx');

    cy.visit('/budgets', {
      onBeforeLoad(win) {
        setupAuth(win);
      },
    });
    cy.wait('@getBudgetsSynced');
    cy.get('app-budget-progress-card').eq(2).should('contain.text', '90%');
    cy.get('app-budget-alert-banner').should('contain.text', 'Mua sắm (90%)');
  });

  // TC_BG_20
  it('TC_BG_20_responsive_mobileViewportShouldRenderBudgetCardsCleanly', () => {
    cy.viewport(375, 812);
    visitBudgets();
    cy.get('app-budget-progress-card').should('have.length', 4);
  });

  // =========================================================
  // NHÓM 6: BỔ SUNG VALIDATION, TRẠNG THÁI & TƯƠNG TÁC NÂNG CAO
  // =========================================================

  // TC_BG_21
  it('TC_BG_21_createBudget_allPresetChipsShouldPopulateExactAmounts', () => {
    visitBudgets();
    cy.get('.create-budget-btn').first().click();

    cy.contains('.preset-chip', '500.000').click();
    cy.get('#budget-amount-input').should('have.value', '500000');
    cy.contains('.preset-chip', '1.000.000').click();
    cy.get('#budget-amount-input').should('have.value', '1000000');
    cy.contains('.preset-chip', '5.000.000').click();
    cy.get('#budget-amount-input').should('have.value', '5000000');
  });

  // TC_BG_22
  it('TC_BG_22_createBudget_sameStartAndEndDateShouldBeAllowed', () => {
    visitBudgets();
    cy.get('.create-budget-btn').first().click();
    cy.get('app-budget-form select[formControlName="categoryId"]').select('Giải trí');
    cy.get('#budget-amount-input').clear().type('1500000');
    cy.get('app-budget-form input[formControlName="startDate"]').clear().type('2026-12-19');
    cy.get('app-budget-form input[formControlName="endDate"]').clear().type('2026-12-19');
    cy.get('app-budget-form button[type="submit"]').click();

    cy.wait('@createBudget').its('request.body').should('include', {
      startDate: '2026-12-19',
      endDate: '2026-12-19',
    });
  });

  // TC_BG_23
  it('TC_BG_23_createBudget_cleanFormShouldCloseWithoutDiscardPrompt', () => {
    visitBudgets();
    cy.get('.create-budget-btn').first().click();
    cy.get('.modal-close-btn').click();

    cy.get('.discard-banner').should('not.exist');
    cy.get('app-budget-form').should('not.exist');
  });

  // TC_BG_24
  it('TC_BG_24_editBudget_prefillsExistingCategoryAmountAndDates', () => {
    visitBudgets();
    cy.get('app-budget-progress-card').eq(1).contains('button', 'Sửa').click();

    cy.get('#budget-amount-input').should('have.value', '2000000');
    cy.get('app-budget-form input[formControlName="startDate"]').should('have.value', '2026-12-01');
    cy.get('app-budget-form input[formControlName="endDate"]').should('have.value', '2026-12-31');
  });

  // TC_BG_25
  it('TC_BG_25_editBudget_serverErrorShouldKeepModalOpenAndShowError', () => {
    visitBudgets();
    cy.intercept('PUT', '**/api/v1/budgets/*', {
      statusCode: 400,
      body: { code: 400, message: 'Hạn mức cập nhật không hợp lệ.' },
    }).as('updateErr');

    cy.get('app-budget-progress-card').eq(1).contains('button', 'Sửa').click();
    cy.get('#budget-amount-input').clear().type('3500000');
    cy.get('app-budget-form button[type="submit"]').click();
    cy.wait('@updateErr');

    cy.get('#budget-form-title').should('be.visible');
    cy.get('.form-error-banner').should('contain.text', 'Hạn mức cập nhật không hợp lệ.');
  });

  // TC_BG_26
  it('TC_BG_26_combinedFilter_statusAndSearchTogetherShouldFilterAccurately', () => {
    visitBudgets();

    cy.contains('.status-pill', 'Đang áp dụng').click();
    cy.get('input[aria-label="Tìm ngân sách theo danh mục"]').type('Di chuyển');
    cy.get('app-budget-progress-card').should('have.length', 1).and('contain.text', 'Di chuyển');

    cy.contains('.status-pill', 'Tạm ngưng').click();
    cy.get('app-budget-progress-card').should('not.exist');
    cy.get('.budget-empty').should('contain.text', 'Không tìm thấy ngân sách phù hợp');
  });

  // TC_BG_27
  it('TC_BG_27_searchFilter_caseInsensitiveAndTrimmedShouldMatch', () => {
    visitBudgets();

    cy.get('input[aria-label="Tìm ngân sách theo danh mục"]').type('  MUA SẮM  ');
    cy.get('app-budget-progress-card').should('have.length', 1).and('contain.text', 'Mua sắm');
  });

  // TC_BG_28
  it('TC_BG_28_alertBanner_onlyNearLimitShouldHideExceededPhrase', () => {
    visitBudgets({
      budgets: initialBudgets.filter((b) => b.warningStatus === 'NEAR_LIMIT'),
    });

    cy.get('app-budget-alert-banner')
      .should('contain.text', '1 ngân sách đang gần đạt ngưỡng cảnh báo')
      .and('not.contain.text', 'vượt hạn mức');
  });

  // TC_BG_29
  it('TC_BG_29_alertBanner_onlyExceededShouldShowDangerStyleAndExceededPhrase', () => {
    visitBudgets({
      budgets: initialBudgets.filter((b) => b.warningStatus === 'EXCEEDED'),
    });

    cy.get('app-budget-alert-banner .alert-banner').should('have.class', 'alert-banner-danger');
    cy.get('app-budget-alert-banner').should('contain.text', '1 ngân sách đã vượt hạn mức chi tiêu');
  });

  // TC_BG_30
  it('TC_BG_30_alertBanner_shouldHideWhenAllActiveBudgetsAreNormal', () => {
    visitBudgets({
      budgets: initialBudgets.filter((b) => b.warningStatus === 'NORMAL'),
    });

    cy.get('app-budget-alert-banner').should('not.exist');
  });

  // TC_BG_31
  it('TC_BG_31_inactiveBudgetWithNearLimit_shouldNotTriggerActiveAlertBanner', () => {
    visitBudgets({
      budgets: [
        { ...initialBudgets[1], isActive: false },
        initialBudgets[2],
      ],
    });

    cy.get('app-budget-alert-banner').should('not.exist');
  });

  // TC_BG_32
  it('TC_BG_32_deleteBudget_backdropClickShouldCancelDeleteDialog', () => {
    visitBudgets();

    cy.get('app-budget-progress-card').eq(3).contains('button', 'Xóa').click();
    cy.get('.confirm-dialog').should('be.visible');
    cy.get('.confirm-backdrop').click('topLeft');
    cy.get('.confirm-dialog').should('not.exist');
    cy.get('app-budget-progress-card').should('have.length', 4);
  });

  // TC_BG_33
  it('TC_BG_33_auth_unauthenticatedVisitToBudgetsShouldRedirectToLogin', () => {
    cy.clearAllSessionStorage();
    cy.visit('/budgets');
    cy.url().should('include', '/login');
  });
});
