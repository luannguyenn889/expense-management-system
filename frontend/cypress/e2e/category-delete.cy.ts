describe('U3.3: E2E Automation Test - Xóa Danh Mục', () => {
  const baseCategories = [
    { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 2, userId: 1, categoryName: 'Cafe sáng', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 3, userId: 1, categoryName: 'Thưởng quý', categoryType: 'INCOME', isActive: true },
    { categoryId: 4, userId: 1, categoryName: 'Mua sách', categoryType: 'EXPENSE', isActive: true },
  ];

  const setupAuth = (win: Window, role = 'USER') => {
    win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
    win.sessionStorage.setItem('expense-management-user-full-name', 'Nguyễn Văn A');
    win.sessionStorage.setItem('expense-management-username', 'nguyenvana');
    win.sessionStorage.setItem('expense-management-user-role', role);
  };

  beforeEach(() => {
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: baseCategories },
    }).as('getCategories');

    cy.visit('/categories', { onBeforeLoad: (win) => setupAuth(win) });
    cy.wait('@getCategories', { timeout: 10000 });
  });

  // TC_U3.3_01
  it('TC_U3.3_01_personalCategory_shouldShowDeleteButtonWhileSharedShowsReadonly', () => {
    cy.contains('.category-item', 'Cafe sáng')
      .find('button[aria-label="Xóa danh mục Cafe sáng"]')
      .should('be.visible');
    cy.contains('.category-item', 'Ăn uống')
      .should('contain.text', 'Mặc định')
      .find('button[aria-label="Xóa danh mục Ăn uống"]')
      .should('not.exist');
  });

  // TC_U3.3_02
  it('TC_U3.3_02_clickDelete_shouldOpenConfirmationDialogWithPreservationNotice', () => {
    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();

    cy.get('#delete-category-title').should('be.visible').and('contain.text', 'Xóa danh mục?');
    cy.get('.modal-description')
      .should('contain.text', 'Cafe sáng')
      .and('contain.text', 'Dữ liệu giao dịch cũ liên quan vẫn cần được bảo toàn.');
    cy.get('.modal-card button.danger-btn').should('contain.text', 'Xác nhận xóa');
  });

  // TC_U3.3_03
  it('TC_U3.3_03_deleteDialog_clickCancel_shouldCloseWithoutCallingApi', () => {
    cy.intercept('DELETE', '**/api/v1/categories/*').as('deleteCat');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.secondary-btn').click();

    cy.get('#delete-category-title').should('not.exist');
    cy.contains('.category-item', 'Cafe sáng').should('be.visible');
    cy.get('@deleteCat.all').should('have.length', 0);
  });

  // TC_U3.3_04
  it('TC_U3.3_04_deleteDialog_clickBackdrop_shouldCloseWithoutCallingApi', () => {
    cy.intercept('DELETE', '**/api/v1/categories/*').as('deleteCat');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.dialog-backdrop').click('topLeft');

    cy.get('#delete-category-title').should('not.exist');
    cy.get('@deleteCat.all').should('have.length', 0);
  });

  // TC_U3.3_05
  it('TC_U3.3_05_deleteDialog_clickInsideModal_shouldRemainOpen', () => {
    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card').click();

    cy.get('#delete-category-title').should('be.visible');
  });

  // TC_U3.3_06
  it('TC_U3.3_06_deleteDialog_cancelCategoryAThenOpenCategoryB_shouldShowCategoryBName', () => {
    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-description').should('contain.text', 'Cafe sáng');
    cy.get('.modal-card button.secondary-btn').click();

    cy.get('button[aria-label="Xóa danh mục Thưởng quý"]').click();
    cy.get('.modal-description').should('contain.text', 'Thưởng quý');
  });

  // TC_U3.3_07
  it('TC_U3.3_07_confirmDeleteExpenseCategory_shouldCallApiAndRemoveFromList', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 2);

    cy.intercept('DELETE', '**/api/v1/categories/2', { statusCode: 204, body: '' }).as('deleteCat2');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reloadCategories');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();

    cy.wait('@deleteCat2');
    cy.wait('@reloadCategories');
    cy.get('#delete-category-title').should('not.exist');
    cy.get('.feedback-success').should('contain.text', 'Đã xóa danh mục "Cafe sáng".');
    cy.contains('.category-item', 'Cafe sáng').should('not.exist');
  });

  // TC_U3.3_08
  it('TC_U3.3_08_confirmDeleteIncomeCategory_shouldRemoveFromList', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 3);

    cy.intercept('DELETE', '**/api/v1/categories/3', { statusCode: 204, body: '' }).as('deleteCat3');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reloadCategories');

    cy.get('button[aria-label="Xóa danh mục Thưởng quý"]').click();
    cy.get('.modal-card button.danger-btn').click();

    cy.wait('@deleteCat3');
    cy.wait('@reloadCategories');
    cy.get('.feedback-success').should('contain.text', 'Đã xóa danh mục "Thưởng quý".');
    cy.contains('.category-item', 'Thưởng quý').should('not.exist');
  });

  // TC_U3.3_09
  it('TC_U3.3_09_afterDeleteExpense_shouldDecrementTotalExpenseAndBadgeCount', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 2);

    cy.intercept('DELETE', '**/api/v1/categories/2', { statusCode: 204, body: '' }).as('deleteCat2');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reloadCategories');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();

    cy.wait('@deleteCat2');
    cy.wait('@reloadCategories');
    cy.contains('.summary-pill', 'Tổng danh mục').find('strong').should('contain.text', '3');
    cy.get('.summary-pill-expense strong').should('contain.text', '2');
    cy.get('.summary-pill-income strong').should('contain.text', '1');
    cy.get('.category-count').should('contain.text', '3');
  });

  // TC_U3.3_10
  it('TC_U3.3_10_afterDeleteIncome_shouldDecrementTotalAndIncomeCount', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 3);

    cy.intercept('DELETE', '**/api/v1/categories/3', { statusCode: 204, body: '' }).as('deleteCat3');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reloadCategories');

    cy.get('button[aria-label="Xóa danh mục Thưởng quý"]').click();
    cy.get('.modal-card button.danger-btn').click();

    cy.wait('@deleteCat3');
    cy.wait('@reloadCategories');
    cy.contains('.summary-pill', 'Tổng danh mục').find('strong').should('contain.text', '3');
    cy.get('.summary-pill-income strong').should('contain.text', '0');
    cy.get('.summary-pill-expense strong').should('contain.text', '3');
  });

  // TC_U3.3_11
  it('TC_U3.3_11_afterDelete_shouldPersistAfterPageReload', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 2);

    cy.intercept('DELETE', '**/api/v1/categories/2', { statusCode: 204, body: '' }).as('deleteCat2');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reloadCategories');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@deleteCat2');
    cy.wait('@reloadCategories');

    cy.reload();
    cy.wait('@reloadCategories');
    cy.contains('.category-item', 'Cafe sáng').should('not.exist');
  });

  // TC_U3.3_12
  it('TC_U3.3_12_deleteMultipleCategoriesSequentially_shouldRemoveBoth', () => {
    const step1 = baseCategories.filter((c) => c.categoryId !== 2);
    const step2 = step1.filter((c) => c.categoryId !== 4);

    cy.intercept('DELETE', '**/api/v1/categories/2', { statusCode: 204, body: '' }).as('del1');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: step1 },
    }).as('reload1');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@del1');
    cy.wait('@reload1');

    cy.intercept('DELETE', '**/api/v1/categories/4', { statusCode: 204, body: '' }).as('del2');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: step2 },
    }).as('reload2');

    cy.get('button[aria-label="Xóa danh mục Mua sách"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@del2');
    cy.wait('@reload2');

    cy.contains('.category-item', 'Cafe sáng').should('not.exist');
    cy.contains('.category-item', 'Mua sách').should('not.exist');
    cy.contains('.summary-pill', 'Tổng danh mục').find('strong').should('contain.text', '2');
  });

  // TC_U3.3_13
  it('TC_U3.3_13_deleteLastPersonalCategory_shouldRetainDefaultSharedCategories', () => {
    const onlyOnePersonal = [
      baseCategories[0],
      baseCategories[1],
    ];
    const onlySharedLeft = [baseCategories[0]];

    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: onlyOnePersonal },
    }).as('getInitial');
    cy.visit('/categories', { onBeforeLoad: (win) => setupAuth(win) });
    cy.wait('@getInitial');

    cy.intercept('DELETE', '**/api/v1/categories/2', { statusCode: 204, body: '' }).as('delLast');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: onlySharedLeft },
    }).as('reloadShared');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@delLast');
    cy.wait('@reloadShared');

    cy.contains('.category-item', 'Ăn uống').should('be.visible').and('contain.text', 'Mặc định');
  });

  // TC_U3.3_14
  it('TC_U3.3_14_deleteLastCategoryInList_shouldShowEmptyState', () => {
    const onlyOne = [baseCategories[1]];

    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: onlyOne },
    }).as('getOnlyOne');
    cy.visit('/categories', { onBeforeLoad: (win) => setupAuth(win) });
    cy.wait('@getOnlyOne');

    cy.intercept('DELETE', '**/api/v1/categories/2', { statusCode: 204, body: '' }).as('delOnly');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [] },
    }).as('reloadEmpty');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@delOnly');
    cy.wait('@reloadEmpty');

    cy.contains('Không có danh mục phù hợp').should('be.visible');
    cy.get('.category-count').should('contain.text', '0');
  });

  // TC_U3.3_15
  it('TC_U3.3_15_deleteCategory_whileExpenseTabActive_shouldStayOnExpenseTab', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 2);

    cy.intercept('DELETE', '**/api/v1/categories/2', { statusCode: 204, body: '' }).as('del2');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reload');

    cy.contains('.tab-button', 'Chi tiêu').click();
    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@del2');
    cy.wait('@reload');

    cy.contains('.tab-button.active', 'Chi tiêu').should('exist');
    cy.contains('.category-item', 'Cafe sáng').should('not.exist');
  });

  // TC_U3.3_16
  it('TC_U3.3_16_deleteCategory_whileSearchFilterActive_shouldPreserveSearchState', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 2);

    cy.intercept('DELETE', '**/api/v1/categories/2', { statusCode: 204, body: '' }).as('del2');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reload');

    cy.get('.search-box input').type('Cafe');
    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@del2');
    cy.wait('@reload');

    cy.get('.search-box input').should('have.value', 'Cafe');
    cy.contains('Không có danh mục phù hợp').should('be.visible');
  });

  // TC_U3.3_17
  it('TC_U3.3_17_softDeletedCategoryWithIsActiveFalse_shouldBeHiddenFromActiveList', () => {
    const withSoftDeleted = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, isActive: false } : c,
    );

    cy.intercept('DELETE', '**/api/v1/categories/2', { statusCode: 204, body: '' }).as('delSoft');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: withSoftDeleted },
    }).as('reloadSoft');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@delSoft');
    cy.wait('@reloadSoft');

    cy.contains('.category-item', 'Cafe sáng').should('not.exist');
    cy.get('.summary-pill-expense strong').should('contain.text', '2');
  });

  // TC_U3.3_18
  it('TC_U3.3_18_deleteCategory_whenApiRejectsWithBusinessError_shouldShowErrorAndKeepItem', () => {
    cy.intercept('DELETE', '**/api/v1/categories/2', {
      statusCode: 409,
      body: { code: 409, message: 'Danh mục đang được sử dụng trong giao dịch' },
    }).as('delConflict');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();

    cy.wait('@delConflict');
    cy.get('.feedback-error')
      .should('be.visible')
      .and('contain.text', 'Danh mục đang được sử dụng trong giao dịch');
    cy.contains('.category-item', 'Cafe sáng').should('be.visible');
  });

  // TC_U3.3_19
  it('TC_U3.3_19_deleteCategory_whileDeleting_shouldShowDeletingLabelAndDisableButton', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 2);

    cy.intercept('DELETE', '**/api/v1/categories/2', {
      delay: 400,
      statusCode: 204,
      body: '',
    }).as('delSlow');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reload');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();

    cy.get('.modal-card button.danger-btn')
      .should('be.disabled')
      .and('contain.text', 'Đang xóa...');

    cy.wait('@delSlow');
    cy.wait('@reload');
  });

  // TC_U3.3_20
  it('TC_U3.3_20_afterDelete_shouldAllowRecreatingCategoryWithSameName', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 2);
    const recreated = {
      categoryId: 99,
      userId: 1,
      categoryName: 'Cafe sáng',
      categoryType: 'EXPENSE',
      isActive: true,
    };

    cy.intercept('DELETE', '**/api/v1/categories/2', { statusCode: 204, body: '' }).as('del2');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reload1');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@del2');
    cy.wait('@reload1');

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: recreated },
    }).as('recreate');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...remaining, recreated] },
    }).as('reload2');

    cy.get('#category-name').type('Cafe sáng');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@recreate');
    cy.wait('@reload2');

    cy.contains('.category-item', 'Cafe sáng').should('be.visible');
  });

  // TC_U3.3_21
  it('TC_U3.3_21_deleteCategory_shouldNotAffectSameNameCategoryOfDifferentType', () => {
    const sameNameList = [
      { categoryId: 10, userId: 1, categoryName: 'Thưởng', categoryType: 'EXPENSE', isActive: true },
      { categoryId: 11, userId: 1, categoryName: 'Thưởng', categoryType: 'INCOME', isActive: true },
    ];
    const afterDeleteExpense = [sameNameList[1]];

    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: sameNameList },
    }).as('getSameName');
    cy.visit('/categories', { onBeforeLoad: (win) => setupAuth(win) });
    cy.wait('@getSameName');

    cy.intercept('DELETE', '**/api/v1/categories/10', { statusCode: 204, body: '' }).as('delExp');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: afterDeleteExpense },
    }).as('reloadAfter');

    cy.contains('.category-item', 'Chi tiêu')
      .find('button[aria-label="Xóa danh mục Thưởng"]')
      .click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@delExp');
    cy.wait('@reloadAfter');

    cy.contains('.category-item', 'Thưởng').should('contain.text', 'Thu nhập');
  });

  // TC_U3.3_22
  it('TC_U3.3_22_adminUser_shouldBeAbleToDeleteSharedCategory', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 1);

    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: baseCategories },
    }).as('getAdminCats');
    cy.visit('/categories', { onBeforeLoad: (win) => setupAuth(win, 'ADMIN') });
    cy.wait('@getAdminCats');

    cy.intercept('DELETE', '**/api/v1/categories/1', { statusCode: 204, body: '' }).as('delShared');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reloadAdmin');

    cy.get('button[aria-label="Xóa danh mục Ăn uống"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@delShared');
    cy.wait('@reloadAdmin');

    cy.contains('.category-item', 'Ăn uống').should('not.exist');
  });

  // TC_U3.3_23
  it('TC_U3.3_23_afterDelete_switchingTabsShouldShowAccurateFilteredCounts', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 2);

    cy.intercept('DELETE', '**/api/v1/categories/2', { statusCode: 204, body: '' }).as('del2');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reload');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@del2');
    cy.wait('@reload');

    cy.contains('.tab-button', 'Chi tiêu').click();
    cy.get('.category-count').should('contain.text', '2');
    cy.contains('.tab-button', 'Thu nhập').click();
    cy.get('.category-count').should('contain.text', '1');
  });

  // TC_U3.3_24
  it('TC_U3.3_24_afterDeleteError_deleteAnotherCategorySuccessfully_shouldReplaceErrorBanner', () => {
    const remaining = baseCategories.filter((c) => c.categoryId !== 4);

    cy.intercept('DELETE', '**/api/v1/categories/2', {
      statusCode: 409,
      body: { code: 409, message: 'Danh mục đang được sử dụng' },
    }).as('delFail');

    cy.get('button[aria-label="Xóa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@delFail');
    cy.get('.feedback-error').should('be.visible');
    cy.get('.modal-card button.secondary-btn').click();

    cy.intercept('DELETE', '**/api/v1/categories/4', { statusCode: 204, body: '' }).as('delOk');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: remaining },
    }).as('reload');

    cy.get('button[aria-label="Xóa danh mục Mua sách"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@delOk');
    cy.wait('@reload');

    cy.get('.feedback-error').should('not.exist');
    cy.get('.feedback-success').should('contain.text', 'Đã xóa danh mục "Mua sách".');
  });
});
