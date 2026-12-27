describe('U3.4: E2E Automation Test - Phân Biệt Danh Mục Thu và Chi', () => {
  const mixedCategories = [
    { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 2, userId: null, categoryName: 'Di chuyển', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 3, userId: null, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
    { categoryId: 4, userId: 1, categoryName: 'Cafe sáng', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 5, userId: 1, categoryName: 'Thưởng dự án', categoryType: 'INCOME', isActive: true },
    { categoryId: 6, userId: 1, categoryName: 'Danh mục ẩn', categoryType: 'EXPENSE', isActive: false },
  ];

  const setupAuth = (win: Window) => {
    win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
    win.sessionStorage.setItem('expense-management-user-full-name', 'Nguyễn Văn A');
    win.sessionStorage.setItem('expense-management-username', 'nguyenvana');
    win.sessionStorage.setItem('expense-management-user-role', 'USER');
  };

  beforeEach(() => {
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: mixedCategories },
    }).as('getCategories');

    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories', { timeout: 10000 });
  });

  // TC_U3.4_01
  it('TC_U3.4_01_allTab_shouldDisplayBothIncomeAndExpenseActiveCategories', () => {
    cy.contains('.tab-button.active', 'Tất cả').should('exist');
    cy.get('.category-item').should('have.length', 5);
    cy.get('.category-count').should('contain.text', '5');
    cy.contains('.category-item', 'Danh mục ẩn').should('not.exist');
  });

  // TC_U3.4_02
  it('TC_U3.4_02_summaryStrip_shouldCountIncomeAndExpenseSeparately', () => {
    cy.get('.summary-pill-income strong').should('contain.text', '2');
    cy.get('.summary-pill-expense strong').should('contain.text', '3');
    cy.contains('.summary-pill', 'Tổng danh mục').find('strong').should('contain.text', '6');
  });

  // TC_U3.4_03
  it('TC_U3.4_03_incomeCategory_shouldRenderIncomeBadgeAndDownArrowIcon', () => {
    cy.contains('.category-item', 'Lương').within(() => {
      cy.get('.type-badge.badge-income').should('contain.text', 'Thu nhập');
      cy.get('.category-icon.icon-income').should('contain.text', 'south_west');
    });
  });

  // TC_U3.4_04
  it('TC_U3.4_04_expenseCategory_shouldRenderExpenseBadgeAndUpArrowIcon', () => {
    cy.contains('.category-item', 'Ăn uống').within(() => {
      cy.get('.type-badge.badge-expense').should('contain.text', 'Chi tiêu');
      cy.get('.category-icon.icon-expense').should('contain.text', 'north_east');
    });
  });

  // TC_U3.4_05
  it('TC_U3.4_05_expenseTab_shouldFilterOnlyExpenseCategories', () => {
    cy.contains('.tab-button', 'Chi tiêu').click();

    cy.contains('.tab-button.active', 'Chi tiêu').should('exist');
    cy.get('.category-item').should('have.length', 3);
    cy.get('.category-count').should('contain.text', '3');
    cy.contains('.category-item', 'Ăn uống').should('be.visible');
    cy.contains('.category-item', 'Cafe sáng').should('be.visible');
    cy.contains('.category-item', 'Lương').should('not.exist');
    cy.contains('.category-item', 'Thưởng dự án').should('not.exist');
  });

  // TC_U3.4_06
  it('TC_U3.4_06_incomeTab_shouldFilterOnlyIncomeCategories', () => {
    cy.contains('.tab-button', 'Thu nhập').click();

    cy.contains('.tab-button.active', 'Thu nhập').should('exist');
    cy.get('.category-item').should('have.length', 2);
    cy.get('.category-count').should('contain.text', '2');
    cy.contains('.category-item', 'Lương').should('be.visible');
    cy.contains('.category-item', 'Thưởng dự án').should('be.visible');
    cy.contains('.category-item', 'Ăn uống').should('not.exist');
  });

  // TC_U3.4_07
  it('TC_U3.4_07_switchTabsSequentially_shouldUpdateListAndCountsAccurately', () => {
    cy.contains('.tab-button', 'Chi tiêu').click();
    cy.get('.category-count').should('contain.text', '3');

    cy.contains('.tab-button', 'Thu nhập').click();
    cy.get('.category-count').should('contain.text', '2');

    cy.contains('.tab-button', 'Tất cả').click();
    cy.get('.category-count').should('contain.text', '5');
  });

  // TC_U3.4_08
  it('TC_U3.4_08_expenseTabWithSearchKeyword_shouldCombineTypeAndKeywordFilter', () => {
    cy.contains('.tab-button', 'Chi tiêu').click();
    cy.get('.search-box input').type('cafe');

    cy.get('.category-item').should('have.length', 1);
    cy.contains('.category-item', 'Cafe sáng').should('be.visible');
  });

  // TC_U3.4_09
  it('TC_U3.4_09_incomeTabWithExpenseKeyword_shouldShowEmptyState', () => {
    cy.contains('.tab-button', 'Thu nhập').click();
    cy.get('.search-box input').type('Cafe');

    cy.get('.category-item').should('have.length', 0);
    cy.contains('Không có danh mục phù hợp').should('be.visible');
  });

  // TC_U3.4_10
  it('TC_U3.4_10_clearSearchWhileOnIncomeTab_shouldKeepIncomeTabActive', () => {
    cy.contains('.tab-button', 'Thu nhập').click();
    cy.get('.search-box input').type('Lương');
    cy.get('.category-item').should('have.length', 1);

    cy.get('.search-box input').clear();
    cy.get('.category-item').should('have.length', 2);
    cy.contains('.category-item', 'Ăn uống').should('not.exist');
  });

  // TC_U3.4_11
  it('TC_U3.4_11_createForm_defaultType_shouldBeExpense', () => {
    cy.get('#category-type').should('have.value', 'EXPENSE');
    cy.get('#category-type option[value="EXPENSE"]').should('contain.text', 'Chi tiêu');
    cy.get('#category-type option[value="INCOME"]').should('contain.text', 'Thu nhập');
  });

  // TC_U3.4_12
  it('TC_U3.4_12_createCategory_withExpenseType_shouldIncrementExpenseCountOnly', () => {
    const newCat = { categoryId: 10, userId: 1, categoryName: 'Mua sắm', categoryType: 'EXPENSE', isActive: true };
    cy.intercept('POST', '**/api/v1/categories', { statusCode: 201, body: { code: 201, message: 'OK', data: newCat } }).as('createExp');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [...mixedCategories, newCat] } }).as('reload');

    cy.get('#category-name').type('Mua sắm');
    cy.get('#category-type').select('EXPENSE');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@createExp');
    cy.wait('@reload');

    cy.get('.summary-pill-expense strong').should('contain.text', '4');
    cy.get('.summary-pill-income strong').should('contain.text', '2');
  });

  // TC_U3.4_13
  it('TC_U3.4_13_createCategory_withIncomeType_shouldIncrementIncomeCountOnly', () => {
    const newCat = { categoryId: 11, userId: 1, categoryName: 'Cổ tức', categoryType: 'INCOME', isActive: true };
    cy.intercept('POST', '**/api/v1/categories', { statusCode: 201, body: { code: 201, message: 'OK', data: newCat } }).as('createInc');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [...mixedCategories, newCat] } }).as('reload');

    cy.get('#category-name').type('Cổ tức');
    cy.get('#category-type').select('INCOME');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@createInc');
    cy.wait('@reload');

    cy.get('.summary-pill-income strong').should('contain.text', '3');
    cy.get('.summary-pill-expense strong').should('contain.text', '3');
  });

  // TC_U3.4_14
  it('TC_U3.4_14_changeCategoryType_fromExpenseToIncome_shouldMoveBetweenTabs', () => {
    const updated = mixedCategories.map((c) => (c.categoryId === 4 ? { ...c, categoryType: 'INCOME' } : c));
    cy.intercept('PUT', '**/api/v1/categories/4', (req) => {
      expect(req.body.categoryType).to.equal('INCOME');
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updated[3] } });
    }).as('changeType');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: updated } }).as('reload');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-type').select('INCOME');
    cy.get('.modal-card button[type="submit"]').click();
    cy.wait('@changeType');
    cy.wait('@reload');

    cy.get('.summary-pill-income strong').should('contain.text', '3');
    cy.get('.summary-pill-expense strong').should('contain.text', '2');
    cy.contains('.tab-button', 'Thu nhập').click();
    cy.contains('.category-item', 'Cafe sáng').should('be.visible');
  });

  // TC_U3.4_15
  it('TC_U3.4_15_changeCategoryType_fromIncomeToExpense_shouldUpdateCounts', () => {
    const updated = mixedCategories.map((c) => (c.categoryId === 5 ? { ...c, categoryType: 'EXPENSE' } : c));
    cy.intercept('PUT', '**/api/v1/categories/5', (req) => {
      expect(req.body.categoryType).to.equal('EXPENSE');
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updated[4] } });
    }).as('changeType');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: updated } }).as('reload');

    cy.get('button[aria-label="Sửa danh mục Thưởng dự án"]').click();
    cy.get('#edit-category-type').select('EXPENSE');
    cy.get('.modal-card button[type="submit"]').click();
    cy.wait('@changeType');
    cy.wait('@reload');

    cy.get('.summary-pill-income strong').should('contain.text', '1');
    cy.get('.summary-pill-expense strong').should('contain.text', '4');
  });

  // TC_U3.4_16
  it('TC_U3.4_16_changeCategoryType_whenUsedByOppositeTransaction_shouldShowError', () => {
    cy.intercept('PUT', '**/api/v1/categories/4', {
      statusCode: 400,
      body: {
        code: 400,
        message: 'Không thể đổi loại danh mục vì danh mục đang được sử dụng bởi giao dịch khác loại',
      },
    }).as('changeTypeBlocked');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-type').select('INCOME');
    cy.get('.modal-card button[type="submit"]').click();
    cy.wait('@changeTypeBlocked');

    cy.get('.feedback-error')
      .should('be.visible')
      .and('contain.text', 'Không thể đổi loại danh mục vì danh mục đang được sử dụng bởi giao dịch khác loại');
  });

  // TC_U3.4_17
  it('TC_U3.4_17_sameNameCategoriesWithDifferentTypes_shouldDisplayBothWithDistinctBadges', () => {
    const dualList = [
      { categoryId: 20, userId: 1, categoryName: 'Thưởng', categoryType: 'EXPENSE', isActive: true },
      { categoryId: 21, userId: 1, categoryName: 'Thưởng', categoryType: 'INCOME', isActive: true },
    ];
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: dualList } }).as('getDual');

    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getDual');

    cy.get('.category-item').should('have.length', 2);
    cy.get('.type-badge.badge-expense').should('contain.text', 'Chi tiêu');
    cy.get('.type-badge.badge-income').should('contain.text', 'Thu nhập');
  });

  // TC_U3.4_18
  it('TC_U3.4_18_emptyTabState_whenNoIncomeCategoriesExist_shouldShowEmptyMessage', () => {
    const onlyExpense = mixedCategories.filter((c) => c.categoryType === 'EXPENSE');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: onlyExpense } }).as('getOnlyExp');

    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getOnlyExp');

    cy.contains('.tab-button', 'Thu nhập').click();
    cy.get('.category-count').should('contain.text', '0');
    cy.contains('Không có danh mục phù hợp').should('be.visible');
  });

  // TC_U3.4_19
  it('TC_U3.4_19_transactionsDepositModal_shouldShowOnlyIncomeCategories', () => {
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [{ walletId: 1, walletName: 'Ví chính', balance: 500000, walletType: 'CASH', isActive: true }] },
    }).as('getWallets');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: mixedCategories },
    }).as('getCats');
    cy.intercept('GET', '**/api/v1/transactions*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 } },
    }).as('getTx');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getCats', '@getTx']);

    cy.contains('button', 'Nạp tiền vào ví').click();
    cy.get('select[formControlName="categoryId"]').last().should('contain.text', 'Lương')
      .and('contain.text', 'Thưởng dự án')
      .and('not.contain.text', 'Ăn uống')
      .and('not.contain.text', 'Cafe sáng');
  });

  // TC_U3.4_20
  it('TC_U3.4_20_transactionsEditExpense_shouldShowOnlyExpenseCategories', () => {
    const sampleTx = {
      transactionId: 100,
      walletId: 1,
      walletName: 'Ví chính',
      categoryId: 1,
      categoryName: 'Ăn uống',
      transactionType: 'EXPENSE',
      amount: 50000,
      transactionDate: '2026-12-08T12:00:00',
      note: 'Ăn trưa',
    };
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [{ walletId: 1, walletName: 'Ví chính', balance: 500000, walletType: 'CASH', isActive: true }] },
    }).as('getWallets');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: mixedCategories },
    }).as('getCats');
    cy.intercept('GET', '**/api/v1/transactions*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: { items: [sampleTx], page: 0, size: 10, totalElements: 1, totalPages: 1 } },
    }).as('getTx');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getCats', '@getTx']);

    cy.contains('.tx-item', 'Ăn trưa').contains('button', 'Sửa').click();
    cy.get('section[role="dialog"] select[formControlName="categoryId"]')
      .should('contain.text', 'Ăn uống')
      .and('contain.text', 'Cafe sáng')
      .and('not.contain.text', 'Lương')
      .and('not.contain.text', 'Thưởng dự án');
  });

  // TC_U3.4_21
  it('TC_U3.4_21_transactionsEditIncome_shouldShowOnlyIncomeCategories', () => {
    const sampleTx = {
      transactionId: 101,
      walletId: 1,
      walletName: 'Ví chính',
      categoryId: 3,
      categoryName: 'Lương',
      transactionType: 'INCOME',
      amount: 5000000,
      transactionDate: '2026-12-08T12:00:00',
      note: 'Lương tháng 12',
    };
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [{ walletId: 1, walletName: 'Ví chính', balance: 500000, walletType: 'CASH', isActive: true }] },
    }).as('getWallets');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: mixedCategories },
    }).as('getCats');
    cy.intercept('GET', '**/api/v1/transactions*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: { items: [sampleTx], page: 0, size: 10, totalElements: 1, totalPages: 1 } },
    }).as('getTx');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getCats', '@getTx']);

    cy.contains('.tx-item', 'Lương tháng 12').contains('button', 'Sửa').click();
    cy.get('section[role="dialog"] select[formControlName="categoryId"]')
      .should('contain.text', 'Lương')
      .and('contain.text', 'Thưởng dự án')
      .and('not.contain.text', 'Ăn uống')
      .and('not.contain.text', 'Cafe sáng');
  });

  // TC_U3.4_22
  it('TC_U3.4_22_typeClassification_shouldPersistAfterReload', () => {
    cy.reload();
    cy.wait('@getCategories');

    cy.contains('.category-item', 'Lương').should('contain.text', 'Thu nhập');
    cy.contains('.category-item', 'Ăn uống').should('contain.text', 'Chi tiêu');
  });

  // TC_U3.4_23
  it('TC_U3.4_23_deleteIncomeCategory_shouldDecrementIncomeCountOnly', () => {
    const remaining = mixedCategories.filter((c) => c.categoryId !== 5);
    cy.intercept('DELETE', '**/api/v1/categories/5', { statusCode: 204, body: '' }).as('delInc');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: remaining } }).as('reload');

    cy.get('button[aria-label="Xóa danh mục Thưởng dự án"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@delInc');
    cy.wait('@reload');

    cy.get('.summary-pill-income strong').should('contain.text', '1');
    cy.get('.summary-pill-expense strong').should('contain.text', '3');
  });

  // TC_U3.4_24
  it('TC_U3.4_24_deleteExpenseCategory_shouldDecrementExpenseCountOnly', () => {
    const remaining = mixedCategories.filter((c) => c.categoryId !== 4);
    cy.intercept('DELETE', '**/api/v1/categories/4', { statusCode: 204, body: '' }).as('delExp');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: remaining } }).as('reload');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@delExp');
    cy.wait('@reload');

    cy.get('.summary-pill-expense strong').should('contain.text', '2');
    cy.get('.summary-pill-income strong').should('contain.text', '2');
  });

  // TC_U3.4_25
  it('TC_U3.4_25_createForm_toggleTypeBeforeSubmit_shouldSubmitFinalSelectedType', () => {
    const created = { categoryId: 12, userId: 1, categoryName: 'Tiền thưởng', categoryType: 'INCOME', isActive: true };
    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body.categoryType).to.equal('INCOME');
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: created } });
    }).as('createFinal');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [...mixedCategories, created] } }).as('reload');

    cy.get('#category-name').type('Tiền thưởng');
    cy.get('#category-type').select('INCOME');
    cy.get('#category-type').select('EXPENSE');
    cy.get('#category-type').select('INCOME');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createFinal');
    cy.wait('@reload');
    cy.contains('.category-item', 'Tiền thưởng').should('contain.text', 'Thu nhập');
  });

  // TC_U3.4_26
  it('TC_U3.4_26_createIncomeWhileIncomeTabActive_shouldShowImmediatelyInIncomeTab', () => {
    const created = { categoryId: 13, userId: 1, categoryName: 'Lãi tiết kiệm', categoryType: 'INCOME', isActive: true };
    cy.intercept('POST', '**/api/v1/categories', { statusCode: 201, body: { code: 201, message: 'OK', data: created } }).as('createInc');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [...mixedCategories, created] } }).as('reload');

    cy.contains('.tab-button', 'Thu nhập').click();
    cy.get('#category-name').type('Lãi tiết kiệm');
    cy.get('#category-type').select('INCOME');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@createInc');
    cy.wait('@reload');

    cy.contains('.category-item', 'Lãi tiết kiệm').should('be.visible');
    cy.get('.category-count').should('contain.text', '3');
  });

  // TC_U3.4_27
  it('TC_U3.4_27_createIncomeWhileExpenseTabActive_shouldNotLeakIntoExpenseTab', () => {
    const created = { categoryId: 14, userId: 1, categoryName: 'Thu ngoài giờ', categoryType: 'INCOME', isActive: true };
    cy.intercept('POST', '**/api/v1/categories', { statusCode: 201, body: { code: 201, message: 'OK', data: created } }).as('createInc');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [...mixedCategories, created] } }).as('reload');

    cy.contains('.tab-button', 'Chi tiêu').click();
    cy.get('#category-name').type('Thu ngoài giờ');
    cy.get('#category-type').select('INCOME');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@createInc');
    cy.wait('@reload');

    cy.contains('.category-item', 'Thu ngoài giờ').should('not.exist');
    cy.contains('.tab-button', 'Thu nhập').click();
    cy.contains('.category-item', 'Thu ngoài giờ').should('be.visible');
  });

  // TC_U3.4_28
  it('TC_U3.4_28_searchWithWhitespaceKeyword_shouldTrimAndFindMatchingType', () => {
    cy.contains('.tab-button', 'Thu nhập').click();
    cy.get('.search-box input').type('   lương   ');

    cy.get('.category-item').should('have.length', 1);
    cy.contains('.category-item', 'Lương').should('be.visible');
  });

  // TC_U3.4_29
  it('TC_U3.4_29_openEditModal_shouldPreSelectMatchingCategoryType', () => {
    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-type').should('have.value', 'EXPENSE');
    cy.get('.modal-card button.secondary-btn').click();

    cy.get('button[aria-label="Sửa danh mục Thưởng dự án"]').click();
    cy.get('#edit-category-type').should('have.value', 'INCOME');
  });

  // TC_U3.4_30
  it('TC_U3.4_30_transactionsDepositModal_shouldExcludeInactiveCategories', () => {
    const withInactiveIncome = [
      ...mixedCategories,
      { categoryId: 99, userId: 1, categoryName: 'Thu nhập đã ẩn', categoryType: 'INCOME', isActive: false },
    ];
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [{ walletId: 1, walletName: 'Ví chính', balance: 500000, walletType: 'CASH', isActive: true }] },
    }).as('getWallets');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: withInactiveIncome },
    }).as('getCats');
    cy.intercept('GET', '**/api/v1/transactions*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 } },
    }).as('getTx');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getCats', '@getTx']);

    cy.contains('button', 'Nạp tiền vào ví').click();
    cy.get('select[formControlName="categoryId"]').last().should('not.contain.text', 'Thu nhập đã ẩn');
  });
});
