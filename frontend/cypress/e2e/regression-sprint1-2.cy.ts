export {};

const setupAuth = (win: Window) => {
  win.sessionStorage.setItem('expense-management-token', 'mock-jwt-regression');
  win.sessionStorage.setItem('expense-management-user-full-name', 'Trần Minh Vương');
  win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
  win.sessionStorage.setItem('expense-management-user-email', 'vuong@gmail.com');
  win.sessionStorage.setItem('expense-management-user-role', 'USER');
};

const sampleWallets = [
  { walletId: 1, walletName: 'Ví Tiền Mặt', walletType: 'CASH', balance: 5000000, isActive: true },
  { walletId: 2, walletName: 'Ví Vietcombank', walletType: 'BANK_ACCOUNT', balance: 15000000, isActive: true },
  { walletId: 3, walletName: 'Ví MoMo Cũ', walletType: 'MOMO', balance: 200000, isActive: false },
];

const sampleCategories = [
  { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
  { categoryId: 2, userId: null, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
  { categoryId: 3, userId: 1, categoryName: 'Cafe cá nhân', categoryType: 'EXPENSE', isActive: true },
];

const sampleTransactions = [
  {
    transactionId: 101,
    walletId: 1,
    walletName: 'Ví Tiền Mặt',
    destinationWalletId: null,
    destinationWalletName: null,
    categoryId: 1,
    categoryName: 'Ăn uống',
    transactionType: 'EXPENSE',
    amount: 150000,
    transactionDate: '2026-12-18T12:00:00',
    note: 'Cơm trưa',
  },
  {
    transactionId: 102,
    walletId: 2,
    walletName: 'Ví Vietcombank',
    destinationWalletId: null,
    destinationWalletName: null,
    categoryId: 2,
    categoryName: 'Lương',
    transactionType: 'INCOME',
    amount: 10000000,
    transactionDate: '2026-12-10T09:00:00',
    note: 'Lương tháng 12',
  },
];

const setupCommonIntercepts = () => {
  cy.intercept('GET', '**/api/v1/wallets*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: sampleWallets },
  }).as('getWallets');

  cy.intercept('GET', '**/api/v1/categories*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: sampleCategories },
  }).as('getCategories');

  cy.intercept('GET', '**/api/v1/budgets/alerts*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: [] },
  }).as('getAlerts');

  cy.intercept('GET', '**/api/v1/budgets', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: [] },
  }).as('getBudgets');

  cy.intercept('GET', '**/api/v1/transactions/summary*', {
    statusCode: 200,
    body: {
      code: 200,
      message: 'Success',
      data: {
        fromDate: '2026-12-01T00:00:00',
        toDate: '2026-12-31T23:59:59',
        totalIncome: 10000000,
        totalExpense: 150000,
        netBalance: 9850000,
        totalWalletBalance: 20000000,
        transactionCount: 2,
        categoryBreakdown: [],
      },
    },
  }).as('getSummary');

  cy.intercept('GET', '**/api/v1/transactions/comparison*', {
    statusCode: 200,
    body: { code: 200, message: 'Success', data: null },
  }).as('getComparison');

  cy.intercept('GET', '**/api/v1/transactions?*', {
    statusCode: 200,
    body: {
      code: 200,
      message: 'Success',
      data: {
        items: sampleTransactions,
        content: sampleTransactions,
        page: 0,
        size: 10,
        totalElements: sampleTransactions.length,
        totalPages: 1,
      },
    },
  }).as('getTransactions');
};

describe('Regression Sprint 1-2: Đăng Nhập, Ví, Danh Mục, Chuyển/Nạp Tiền & Lịch Sử Giao Dịch', () => {
  // TC_REG3_01
  it('TC_REG3_01_login_validCredentialsShouldRedirectToDashboard', () => {
    setupCommonIntercepts();
    cy.intercept('POST', '**/api/v1/auth/login', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: {
          accessToken: 'mock-jwt-regression',
          tokenType: 'Bearer',
          expiresIn: 86400,
          user: { userId: 1, username: 'tranminhvuong', fullName: 'Trần Minh Vương', email: 'vuong@gmail.com', role: 'USER' },
        },
      },
    }).as('login');

    cy.visit('/login');
    cy.get('input[formControlName="username"]').type('tranminhvuong');
    cy.get('input[formControlName="password"]').type('Password@123');
    cy.get('button[type="submit"]').click();
    cy.wait('@login');
    cy.url().should('include', '/dashboard');
  });

  // TC_REG3_02
  it('TC_REG3_02_login_wrongPasswordShouldShow401Error', () => {
    cy.intercept('POST', '**/api/v1/auth/login', {
      statusCode: 401,
      body: { code: 401, message: 'Email hoặc mật khẩu không chính xác' },
    }).as('loginFail');

    cy.visit('/login');
    cy.get('input[formControlName="username"]').type('tranminhvuong');
    cy.get('input[formControlName="password"]').type('WrongPass@1');
    cy.get('button[type="submit"]').click();
    cy.wait('@loginFail');
    cy.get('.form-alert').should('be.visible');
  });

  // TC_REG3_03
  it('TC_REG3_03_register_linkFromLoginShouldNavigateToRegisterPage', () => {
    cy.visit('/login');
    cy.contains('a', 'Đăng ký').click();
    cy.url().should('include', '/register');
    cy.get('input[formControlName="fullName"]').should('be.visible');
  });

  // TC_REG3_04
  it('TC_REG3_04_walletList_shouldDisplayActiveAndInactiveWalletsAndTotalBalance', () => {
    setupCommonIntercepts();
    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets', { timeout: 10000 });

    cy.contains('Ví Tiền Mặt').should('be.visible');
    cy.contains('Ví Vietcombank').should('be.visible');
    cy.contains('Ví MoMo Cũ').should('be.visible');
    cy.get('.balance-banner').should('contain.text', '20.000.000');
  });

  // TC_REG3_05
  it('TC_REG3_05_walletCreate_shouldCreateNewWalletSuccessfully', () => {
    setupCommonIntercepts();
    cy.intercept('POST', '**/api/v1/wallets', {
      statusCode: 201,
      body: {
        code: 201,
        message: 'Success',
        data: { walletId: 4, walletName: 'Ví Du Lịch', walletType: 'CASH', balance: 2000000, isActive: true },
      },
    }).as('createWallet');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('app-wallet-create-form input[formControlName="walletName"]').type('Ví Du Lịch');
    cy.get('app-wallet-create-form input').eq(1).clear().type('2000000');
    cy.get('app-wallet-create-form button[type="submit"]').click();
    cy.wait('@createWallet');
  });

  // TC_REG3_06
  it('TC_REG3_06_walletEdit_shouldUpdateWalletNameAndShowSuccessBanner', () => {
    setupCommonIntercepts();
    cy.intercept('PUT', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: { walletId: 1, walletName: 'Ví Chi Tiêu Hàng Ngày', walletType: 'CASH', balance: 5000000, isActive: true },
      },
    }).as('updateWallet');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví Tiền Mặt"]').click();
    cy.get('.wallet-action-dialog input[formControlName="walletName"]').clear().type('Ví Chi Tiêu Hàng Ngày');
    cy.get('.wallet-action-dialog button[type="submit"]').click();
    cy.wait('@updateWallet');
    cy.contains('Cập nhật thông tin ví thành công.').should('be.visible');
  });

  // TC_REG3_07
  it('TC_REG3_07_walletDeactivate_shouldHideInactiveWalletFromTransferDropdown', () => {
    setupCommonIntercepts();
    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"] option').should(
      'not.contain.text',
      'Ví MoMo Cũ',
    );
  });

  // TC_REG3_08
  it('TC_REG3_08_walletDeactivate_reactivateButtonShouldCallPatchApi', () => {
    setupCommonIntercepts();
    cy.intercept('PATCH', '**/api/v1/wallets/**', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: { ...sampleWallets[2], isActive: true } },
    }).as('reactivateWallet');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('button[aria-label="Kích hoạt Ví MoMo Cũ"]').click();
    cy.get('.wallet-action-dialog button.wallet-dialog-confirm').click();
    cy.wait('@reactivateWallet');
  });

  // TC_REG3_09
  it('TC_REG3_09_walletTransfer_sourceWalletShouldBeExcludedFromDestination', () => {
    setupCommonIntercepts();
    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"]').select(1);
    cy.get('app-wallet-transfer-form select[formControlName="destinationWalletId"] option').should(
      'not.contain.text',
      'Ví Tiền Mặt',
    );
  });

  // TC_REG3_10
  it('TC_REG3_10_walletTransfer_validTransferShouldSubmitSuccessfully', () => {
    setupCommonIntercepts();
    cy.intercept('POST', '**/api/v1/transactions/transfer', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: {
          transaction: { transactionId: 201, amount: 500000 },
          sourceWalletName: 'Ví Tiền Mặt',
          destinationWalletName: 'Ví Vietcombank',
        },
      },
    }).as('transferApi');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"]').select(1);
    cy.get('app-wallet-transfer-form select[formControlName="destinationWalletId"] option').should('have.length', 2);
    cy.get('app-wallet-transfer-form select[formControlName="destinationWalletId"]').select('Ví Vietcombank (15.000.000\u00a0₫)');
    cy.get('app-wallet-transfer-form input').eq(0).clear().type('500000');
    cy.get('app-wallet-transfer-form button[type="submit"]').click();
    cy.get('.confirm-submit-btn').click();
    cy.wait('@transferApi');
  });

  // TC_REG3_11
  it('TC_REG3_11_categoryList_shouldDistinguishSharedAndPersonalBadges', () => {
    setupCommonIntercepts();
    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories');

    cy.contains('.category-item', 'Ăn uống').should('contain.text', 'Dùng chung');
    cy.contains('.category-item', 'Cafe cá nhân').should('contain.text', 'Cá nhân');
  });

  // TC_REG3_12
  it('TC_REG3_12_categoryCreate_shouldCreatePersonalCategorySuccessfully', () => {
    setupCommonIntercepts();
    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: {
        code: 201,
        message: 'Success',
        data: { categoryId: 10, userId: 1, categoryName: 'Sách vở', categoryType: 'EXPENSE', isActive: true },
      },
    }).as('createCategory');

    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories');

    cy.get('#category-name').type('Sách vở');
    cy.get('#category-type').select('EXPENSE');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@createCategory');
    cy.contains('Sách vở').should('be.visible');
  });

  // TC_REG3_13
  it('TC_REG3_13_categoryRename_shouldUpdatePersonalCategoryName', () => {
    setupCommonIntercepts();
    cy.intercept('PUT', '**/api/v1/categories/3', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: { categoryId: 3, userId: 1, categoryName: 'Trà sữa', categoryType: 'EXPENSE', isActive: true },
      },
    }).as('renameCategory');

    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe cá nhân"]').click();
    cy.get('.modal-card input[formControlName="categoryName"]').clear().type('Trà sữa');
    cy.get('.modal-card button[type="submit"]').click();
    cy.wait('@renameCategory');
    cy.contains('Đã cập nhật danh mục "Trà sữa".').should('be.visible');
  });

  // TC_REG3_14
  it('TC_REG3_14_categoryDelete_usedCategoryShouldShowErrorWhenBackendRejects', () => {
    setupCommonIntercepts();
    cy.intercept('DELETE', '**/api/v1/categories/3', {
      statusCode: 400,
      body: { code: 400, message: 'Không thể xóa danh mục đang được sử dụng bởi giao dịch' },
    }).as('deleteUsedCat');

    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories');

    cy.get('button[aria-label="Xóa danh mục Cafe cá nhân"]').click();
    cy.contains('button', 'Xác nhận xóa').click();
    cy.wait('@deleteUsedCat');
    cy.contains('Không thể xóa danh mục đang được sử dụng bởi giao dịch').should('be.visible');
  });

  // TC_REG3_15
  it('TC_REG3_15_categoryTypeTabs_shouldFilterExpenseAndIncomeCorrectly', () => {
    setupCommonIntercepts();
    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories');

    cy.contains('.tab-button', 'Thu nhập').click();
    cy.get('.category-item').should('have.length', 1).and('contain.text', 'Lương');

    cy.contains('.tab-button', 'Chi tiêu').click();
    cy.get('.category-item').should('have.length', 2);
  });

  // TC_REG3_16
  it('TC_REG3_16_categorySearch_shouldFilterCategoriesByKeyword', () => {
    setupCommonIntercepts();
    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories');

    cy.get('input[placeholder="Tìm tên danh mục..."]').type('Cafe');
    cy.get('.category-item').should('have.length', 1).and('contain.text', 'Cafe cá nhân');
  });

  // TC_REG3_17
  it('TC_REG3_17_transactionDeposit_shouldOnlyShowActiveWalletsAndIncomeCategories', () => {
    setupCommonIntercepts();
    cy.intercept('POST', '**/api/v1/transactions/deposit', {
      statusCode: 201,
      body: { code: 201, message: 'Success', data: { transactionId: 301, amount: 1000000, walletName: 'Ví Tiền Mặt' } },
    }).as('deposit');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getTransactions']);

    cy.contains('button', 'Nạp tiền vào ví').click();
    cy.get('.modal-card select[formControlName="walletId"] option').should('not.contain.text', 'Ví MoMo Cũ');
    cy.get('.modal-card select[formControlName="categoryId"] option').should('contain.text', 'Lương').and('not.contain.text', 'Ăn uống');

    cy.get('.modal-card select[formControlName="walletId"]').select(1);
    cy.get('.modal-card input[formControlName="amount"]').clear().type('1000000');
    cy.contains('button', 'Xác nhận nạp tiền').click();
    cy.wait('@deposit');
  });

  // TC_REG3_18
  it('TC_REG3_18_transactionCreateExpense_shouldOnlyShowExpenseCategories', () => {
    setupCommonIntercepts();
    cy.intercept('POST', '**/api/v1/transactions', {
      statusCode: 201,
      body: { code: 201, message: 'Success', data: { transactionId: 302 } },
    }).as('createTx');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getTransactions']);

    cy.contains('button', 'Thêm giao dịch').click();
    cy.get('app-transaction-create-modal select[formControlName="categoryId"] option')
      .should('contain.text', 'Ăn uống')
      .and('not.contain.text', 'Lương');
    cy.get('app-transaction-create-modal select[formControlName="walletId"]').select(1);
    cy.get('app-transaction-create-modal select[formControlName="categoryId"]').select('Ăn uống');
    cy.get('app-transaction-create-modal input[formControlName="amount"]').clear().type('250000');
    cy.get('app-transaction-create-modal button[type="submit"]').click();
    cy.wait('@createTx');
  });

  // TC_REG3_19
  it('TC_REG3_19_transactionEdit_shouldShowSameTypeCategoriesOnlyAndSave', () => {
    setupCommonIntercepts();
    cy.intercept('PUT', '**/api/v1/transactions/101', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: { ...sampleTransactions[0], amount: 180000 } },
    }).as('updateTx');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getTransactions']);

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get('.modal-card select[formControlName="categoryId"] option').should('contain.text', 'Ăn uống').and('not.contain.text', 'Lương');
    cy.get('.modal-card input[formControlName="amount"]').clear().type('180000');
    cy.get('.modal-card button[type="submit"]').click();
    cy.wait('@updateTx');
  });

  // TC_REG3_20
  it('TC_REG3_20_transactionFilter_shouldFilterByTypeAndKeywordAndReset', () => {
    setupCommonIntercepts();
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getTransactions']);

    cy.get('.filter-grid select[formControlName="transactionType"]').select('EXPENSE');
    cy.get('.filter-grid input[formControlName="keyword"]').type('Cơm');
    cy.contains('button', 'Lọc giao dịch').click();
    cy.wait('@getTransactions').its('request.url').should('include', 'transactionType=EXPENSE');

    cy.contains('button', 'Đặt lại').click();
    cy.get('.filter-grid select[formControlName="transactionType"]').should('have.value', '');
  });

  // TC_REG3_21
  it('TC_REG3_21_transactionHistory_shouldShowTotalCountAndFormattedAmounts', () => {
    setupCommonIntercepts();
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getTransactions']);

    cy.contains('Tổng cộng 2 giao dịch').should('be.visible');
    cy.get('.tx-item').eq(0).should('contain.text', '-150.000').and('contain.text', 'Cơm trưa');
    cy.get('.tx-item').eq(1).should('contain.text', '+10.000.000').and('contain.text', 'Lương tháng 12');
  });

  // TC_REG3_22
  it('TC_REG3_22_profile_shouldUpdateFullNameSuccessfully', () => {
    setupCommonIntercepts();
    cy.intercept('PUT', '**/api/v1/users/me', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: { userId: 1, username: 'tranminhvuong', fullName: 'Trần Minh Vương Updated', email: 'vuong@gmail.com' } },
    }).as('updateProfile');

    cy.visit('/profile', { onBeforeLoad: setupAuth });
    cy.get('input[formControlName="fullName"]').clear().type('Trần Minh Vương Updated');
    cy.contains('button', 'Lưu thay đổi').click();
    cy.wait('@updateProfile');
  });

  // TC_REG3_23
  it('TC_REG3_23_changePassword_shouldOpenTabAndValidateMismatch', () => {
    setupCommonIntercepts();
    cy.visit('/profile', { onBeforeLoad: setupAuth });

    cy.contains('button', 'Đổi mật khẩu').click();
    cy.get('input[formControlName="currentPassword"]').type('OldPass@123');
    cy.get('input[formControlName="newPassword"]').type('NewPass@123');
    cy.get('input[formControlName="confirmPassword"]').type('Mismatch@123').blur();
    cy.contains('Mật khẩu xác nhận không khớp').should('be.visible');
  });

  // TC_REG3_24
  it('TC_REG3_24_authGuard_protectedRoutesShouldRedirectToLoginWhenUnauthenticated', () => {
    cy.visit('/wallets');
    cy.url().should('include', '/login');
    cy.visit('/categories');
    cy.url().should('include', '/login');
    cy.visit('/transactions');
    cy.url().should('include', '/login');
  });

  // TC_REG3_25
  it('TC_REG3_25_logout_shouldClearSessionAndRedirectToLogin', () => {
    setupCommonIntercepts();
    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.contains('button', 'Đăng xuất').click();
    cy.url().should('include', '/login');
    cy.window().then((win) => {
      expect(win.sessionStorage.getItem('expense-management-token')).to.be.null;
    });
  });

  // TC_REG3_26
  it('TC_REG3_26_login_emptyFieldsShouldShowRequiredValidationErrors', () => {
    cy.visit('/login');
    cy.get('button[type="submit"]').click();
    cy.contains('Vui lòng nhập tên đăng nhập.').should('be.visible');
  });

  // TC_REG3_27
  it('TC_REG3_27_walletCreate_duplicate409ShouldShowConflictError', () => {
    setupCommonIntercepts();
    cy.intercept('POST', '**/api/v1/wallets', {
      statusCode: 409,
      body: { code: 409, message: 'Ví có cùng tên và loại đã tồn tại trong tài khoản của bạn' },
    }).as('createDupWallet');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('app-wallet-create-form input[formControlName="walletName"]').type('Ví Tiền Mặt');
    cy.get('app-wallet-create-form input').eq(1).clear().type('1000000');
    cy.get('app-wallet-create-form button[type="submit"]').click();
    cy.wait('@createDupWallet');
    cy.contains('Ví có cùng tên và loại đã tồn tại').should('be.visible');
  });

  // TC_REG3_28
  it('TC_REG3_28_walletCreate_emptyBalanceShouldShowValidationError', () => {
    setupCommonIntercepts();
    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('app-wallet-create-form input[formControlName="walletName"]').type('Ví Trống Số Dư');
    cy.get('app-wallet-create-form input').eq(1).clear().blur();
    cy.get('app-wallet-create-form').should('contain.text', 'Vui lòng nhập số dư ban đầu.');
  });

  // TC_REG3_29
  it('TC_REG3_29_walletEdit_keepingSameNameAndTypeShouldSucceed', () => {
    setupCommonIntercepts();
    cy.intercept('PUT', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: sampleWallets[0] },
    }).as('updateSameWallet');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví Tiền Mặt"]').click();
    cy.get('.wallet-action-dialog button[type="submit"]').click();
    cy.wait('@updateSameWallet');
    cy.contains('Cập nhật thông tin ví thành công.').should('be.visible');
  });

  // TC_REG3_30
  it('TC_REG3_30_walletTransfer_insufficientBalanceShouldShowValidationError', () => {
    setupCommonIntercepts();

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"]').select(1);
    cy.get('app-wallet-transfer-form select[formControlName="destinationWalletId"] option').should('have.length', 2);
    cy.get('app-wallet-transfer-form select[formControlName="destinationWalletId"]').select('Ví Vietcombank (15.000.000\u00a0₫)');
    cy.get('app-wallet-transfer-form input').eq(0).clear().type('99000000');
    cy.get('app-wallet-transfer-form button[type="submit"]').click();
    cy.get('app-wallet-transfer-form').should('contain.text', 'Số tiền chuyển không được vượt quá số dư ví nguồn.');
    cy.get('.confirm-submit-btn').should('not.exist');
  });

  // TC_REG3_31
  it('TC_REG3_31_categoryCreate_blankNameShouldShowValidationError', () => {
    setupCommonIntercepts();
    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories');

    cy.get('#category-name').focus().blur();
    cy.get('.create-panel button[type="submit"]').click();
    cy.contains('Tên danh mục không được để trống').should('be.visible');
  });

  // TC_REG3_32
  it('TC_REG3_32_categoryRename_cancelShouldKeepOriginalName', () => {
    setupCommonIntercepts();
    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe cá nhân"]').click();
    cy.get('.modal-card input[formControlName="categoryName"]').clear().type('Tên nháp');
    cy.contains('.modal-card button', 'Hủy').click();
    cy.get('.modal-card').should('not.exist');
    cy.contains('.category-item', 'Cafe cá nhân').should('be.visible');
  });

  // TC_REG3_33
  it('TC_REG3_33_transactionDeposit_zeroOrNegativeAmountShouldShowError', () => {
    setupCommonIntercepts();
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getTransactions']);

    cy.contains('button', 'Nạp tiền vào ví').click();
    cy.get('.modal-card input[formControlName="amount"]').clear().type('0').blur();
    cy.contains('Số tiền nạp phải lớn hơn 0.').should('be.visible');
  });

  // TC_REG3_34
  it('TC_REG3_34_transactionEdit_cancelShouldCloseModalWithoutSaving', () => {
    setupCommonIntercepts();
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getTransactions']);

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get('.modal-card input[formControlName="amount"]').clear().type('999000');
    cy.contains('.modal-card button', 'Hủy').click();
    cy.get('.modal-card').should('not.exist');
    cy.get('.tx-item').eq(0).should('contain.text', '150.000');
  });

  // TC_REG3_35
  it('TC_REG3_35_login_emptyPasswordShouldShowRequiredValidationError', () => {
    cy.visit('/login');
    cy.get('input[formControlName="username"]').type('tranminhvuong');
    cy.get('button[type="submit"]').click();
    cy.get('.field-error').should('be.visible');
  });

  // TC_REG3_36
  it('TC_REG3_36_walletCreate_blankNameShouldShowValidationError', () => {
    setupCommonIntercepts();
    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('app-wallet-create-form button[type="submit"]').click();
    cy.get('app-wallet-create-form .field-error').should('be.visible');
  });

  // TC_REG3_37
  it('TC_REG3_37_walletEdit_cancelShouldCloseDialogWithoutSaving', () => {
    setupCommonIntercepts();
    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví Tiền Mặt"]').click();
    cy.get('.wallet-action-dialog input[formControlName="walletName"]').clear().type('Tên nháp ví');
    cy.contains('.wallet-action-dialog button', 'Hủy').click();
    cy.get('.wallet-action-dialog').should('not.exist');
    cy.contains('Ví Tiền Mặt').should('be.visible');
  });

  // TC_REG3_38
  it('TC_REG3_38_walletDeactivate_activeWalletShouldCallPatchApi', () => {
    setupCommonIntercepts();
    cy.intercept('PATCH', '**/api/v1/wallets/**', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: { ...sampleWallets[0], isActive: false } },
    }).as('deactivateWallet');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('button[aria-label="Ngừng sử dụng Ví Tiền Mặt"]').click();
    cy.get('.wallet-action-dialog button.wallet-dialog-confirm').click();
    cy.wait('@deactivateWallet');
  });

  // TC_REG3_39
  it('TC_REG3_39_walletTransfer_cancelConfirmationShouldNotCallTransferApi', () => {
    setupCommonIntercepts();
    cy.intercept('POST', '**/api/v1/transactions/transfer', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: { transaction: { transactionId: 202, amount: 300000 } } },
    }).as('transferCancelled');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"]').select(1);
    cy.get('app-wallet-transfer-form select[formControlName="destinationWalletId"] option').should('have.length', 2);
    cy.get('app-wallet-transfer-form select[formControlName="destinationWalletId"]').select('Ví Vietcombank (15.000.000\u00a0₫)');
    cy.get('app-wallet-transfer-form input').eq(0).clear().type('300000');
    cy.get('app-wallet-transfer-form button[type="submit"]').click();
    cy.get('.confirm-cancel-btn').click();
    cy.get('.confirm-submit-btn').should('not.exist');
    cy.get('@transferCancelled.all').should('have.length', 0);
  });

  // TC_REG3_40
  it('TC_REG3_40_categoryList_normalUserShouldNotSeeEditOrDeleteOnSharedCategory', () => {
    setupCommonIntercepts();
    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories');

    cy.contains('.category-item', 'Ăn uống')
      .should('contain.text', 'Mặc định')
      .find('button')
      .should('not.exist');
  });

  // TC_REG3_41
  it('TC_REG3_41_categoryDelete_cancelShouldKeepPersonalCategory', () => {
    setupCommonIntercepts();
    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories');

    cy.get('button[aria-label="Xóa danh mục Cafe cá nhân"]').click();
    cy.contains('.modal-card button', 'Hủy').click();
    cy.get('.modal-card').should('not.exist');
    cy.contains('.category-item', 'Cafe cá nhân').should('be.visible');
  });

  // TC_REG3_42
  it('TC_REG3_42_transactionDeposit_cancelShouldCloseModalWithoutCallingApi', () => {
    setupCommonIntercepts();
    cy.intercept('POST', '**/api/v1/transactions/deposit', {
      statusCode: 201,
      body: { code: 201, message: 'Success', data: { transactionId: 303, amount: 500000, walletName: 'Ví Tiền Mặt' } },
    }).as('depositCancelled');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getTransactions']);

    cy.contains('button', 'Nạp tiền vào ví').click();
    cy.get('.modal-card input[formControlName="amount"]').clear().type('500000');
    cy.contains('.modal-card button', 'Hủy').click();
    cy.get('.modal-card').should('not.exist');
    cy.get('@depositCancelled.all').should('have.length', 0);
  });

  // TC_REG3_43
  it('TC_REG3_43_transactionHistory_emptyFilterResultShouldShowEmptyState', () => {
    setupCommonIntercepts();
    cy.intercept('GET', '**/api/v1/transactions?*', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'Success',
        data: { items: [], content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 },
      },
    }).as('getEmptyTransactions');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getEmptyTransactions']);

    cy.contains('Chưa có giao dịch phù hợp').should('be.visible');
  });

  // TC_REG3_44
  it('TC_REG3_44_profile_emptyFullNameShouldShowValidationError', () => {
    setupCommonIntercepts();
    cy.intercept('PUT', '**/api/v1/users/me', {
      statusCode: 200,
      body: { code: 200, message: 'Success', data: { userId: 1, username: 'tranminhvuong', fullName: '', email: 'vuong@gmail.com' } },
    }).as('updateProfileBlocked');

    cy.visit('/profile', { onBeforeLoad: setupAuth });
    cy.get('input[formControlName="fullName"]').clear();
    cy.contains('button', 'Lưu thay đổi').click();
    cy.get('.profile-field-error').should('be.visible').and('contain.text', 'Vui lòng nhập họ và tên.');
    cy.get('@updateProfileBlocked.all').should('have.length', 0);
  });
});
