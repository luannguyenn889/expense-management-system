describe('U3.2: E2E Automation Test - Đổi Tên Danh Mục', () => {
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

  // TC_U3.2_01
  it('TC_U3.2_01_personalCategory_shouldShowEditButtonWhileSharedShowsReadonly', () => {
    cy.contains('.category-item', 'Cafe sáng')
      .find('button[aria-label="Sửa danh mục Cafe sáng"]')
      .should('be.visible');
    cy.contains('.category-item', 'Ăn uống')
      .should('contain.text', 'Mặc định')
      .find('button[aria-label="Sửa danh mục Ăn uống"]')
      .should('not.exist');
  });

  // TC_U3.2_02
  it('TC_U3.2_02_openEditModal_shouldPreFillCurrentNameAndType', () => {
    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();

    cy.get('#edit-category-title').should('be.visible').and('contain.text', 'Chỉnh sửa danh mục');
    cy.get('#edit-category-name').should('have.value', 'Cafe sáng');
    cy.get('#edit-category-type').should('have.value', 'EXPENSE');
  });

  // TC_U3.2_03
  it('TC_U3.2_03_editModal_clickCancel_shouldCloseWithoutCallingApi', () => {
    cy.intercept('PUT', '**/api/v1/categories/*').as('updateCat');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Tên Nháp');
    cy.get('.modal-card button.secondary-btn').click();

    cy.get('#edit-category-title').should('not.exist');
    cy.contains('.category-item', 'Cafe sáng').should('be.visible');
    cy.contains('.category-item', 'Tên Nháp').should('not.exist');
    cy.get('@updateCat.all').should('have.length', 0);
  });

  // TC_U3.2_04
  it('TC_U3.2_04_editModal_clickBackdrop_shouldCloseWithoutCallingApi', () => {
    cy.intercept('PUT', '**/api/v1/categories/*').as('updateCat');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('.dialog-backdrop').click('topLeft');

    cy.get('#edit-category-title').should('not.exist');
    cy.get('@updateCat.all').should('have.length', 0);
  });

  // TC_U3.2_05
  it('TC_U3.2_05_editModal_clickInsideModal_shouldRemainOpen', () => {
    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('.modal-card').click();

    cy.get('#edit-category-title').should('be.visible');
  });

  // TC_U3.2_06
  it('TC_U3.2_06_editModal_cancelAndReopenSameCategory_shouldResetToOriginalName', () => {
    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Tên Bị Hủy');
    cy.get('.modal-card button.secondary-btn').click();

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').should('have.value', 'Cafe sáng');
  });

  // TC_U3.2_07
  it('TC_U3.2_07_editModal_cancelCategoryAThenOpenCategoryB_shouldShowCategoryBData', () => {
    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Nháp A');
    cy.get('.modal-card button.secondary-btn').click();

    cy.get('button[aria-label="Sửa danh mục Thưởng quý"]').click();
    cy.get('#edit-category-name').should('have.value', 'Thưởng quý');
    cy.get('#edit-category-type').should('have.value', 'INCOME');
  });

  // TC_U3.2_08
  it('TC_U3.2_08_renameCategory_validNewName_shouldUpdateAndShowSuccessBanner', () => {
    const updatedList = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, categoryName: 'Trà sữa chiều' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/2', (req) => {
      expect(req.body).to.deep.equal({ categoryName: 'Trà sữa chiều', categoryType: 'EXPENSE' });
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedList[1] } });
    }).as('renameCat');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Trà sữa chiều');
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@renameCat');
    cy.wait('@reloadCategories');
    cy.get('#edit-category-title').should('not.exist');
    cy.get('.feedback-success').should('contain.text', 'Đã cập nhật danh mục "Trà sữa chiều".');
    cy.contains('.category-item', 'Trà sữa chiều').should('be.visible');
  });

  // TC_U3.2_09
  it('TC_U3.2_09_renameCategory_changeNameAndType_shouldUpdateBadgeAndSummaryCounts', () => {
    const updatedList = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, categoryName: 'Hoàn tiền Cafe', categoryType: 'INCOME' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList[1] },
    }).as('renameType');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Hoàn tiền Cafe');
    cy.get('#edit-category-type').select('INCOME');
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@renameType');
    cy.wait('@reloadCategories');
    cy.contains('.category-item', 'Hoàn tiền Cafe').should('contain.text', 'Thu nhập');
    cy.get('.summary-pill-income strong').should('contain.text', '2');
    cy.get('.summary-pill-expense strong').should('contain.text', '2');
  });

  // TC_U3.2_10
  it('TC_U3.2_10_renameCategory_withLeadingTrailingSpaces_shouldTrimName', () => {
    const updatedList = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, categoryName: 'Cafe Sáng Mới' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/2', (req) => {
      expect(req.body.categoryName).to.equal('Cafe Sáng Mới');
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedList[1] } });
    }).as('renameTrim');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('   Cafe Sáng Mới   ');
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@renameTrim');
    cy.wait('@reloadCategories');
    cy.contains('.category-item', 'Cafe Sáng Mới').should('be.visible');
  });

  // TC_U3.2_11
  it('TC_U3.2_11_renameCategory_byPressingEnterKey_shouldSubmitAndCloseModal', () => {
    const updatedList = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, categoryName: 'Đồ uống' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList[1] },
    }).as('renameEnter');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Đồ uống{enter}');

    cy.wait('@renameEnter');
    cy.wait('@reloadCategories');
    cy.get('#edit-category-title').should('not.exist');
    cy.contains('.category-item', 'Đồ uống').should('be.visible');
  });

  // TC_U3.2_12
  it('TC_U3.2_12_renameCategory_shouldPreservePersonalScopeAndTotalCount', () => {
    const updatedList = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, categoryName: 'Nước ép' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList[1] },
    }).as('renameCat');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Nước ép');
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@renameCat');
    cy.wait('@reloadCategories');
    cy.contains('.category-item', 'Nước ép').should('contain.text', 'Cá nhân');
    cy.contains('.summary-pill', 'Tổng danh mục').find('strong').should('contain.text', '4');
  });

  // TC_U3.2_13
  it('TC_U3.2_13_renameCategory_withEmptyName_shouldShowErrorAndNotCallApi', () => {
    cy.intercept('PUT', '**/api/v1/categories/*').as('updateCat');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear();
    cy.get('.modal-card button[type="submit"]').click();

    cy.contains('.modal-card .field-error', 'Tên danh mục không hợp lệ.').should('be.visible');
    cy.get('@updateCat.all').should('have.length', 0);
  });

  // TC_U3.2_14
  it('TC_U3.2_14_renameCategory_withWhitespaceOnly_shouldShowErrorAndNotCallApi', () => {
    cy.intercept('PUT', '**/api/v1/categories/*').as('updateCat');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('     ');
    cy.get('.modal-card button[type="submit"]').click();

    cy.contains('.modal-card .field-error', 'Tên danh mục không hợp lệ.').should('be.visible');
    cy.get('@updateCat.all').should('have.length', 0);
  });

  // TC_U3.2_15
  it('TC_U3.2_15_renameCategory_pressEnterWhenEmpty_shouldShowErrorAndNotCallApi', () => {
    cy.intercept('PUT', '**/api/v1/categories/*').as('updateCat');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('{enter}');

    cy.contains('.modal-card .field-error', 'Tên danh mục không hợp lệ.').should('be.visible');
    cy.get('@updateCat.all').should('have.length', 0);
  });

  // TC_U3.2_16
  it('TC_U3.2_16_renameCategory_withName1CharLowerBoundary_shouldSucceed', () => {
    const updatedList = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, categoryName: 'C' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/2', (req) => {
      expect(req.body.categoryName).to.equal('C');
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedList[1] } });
    }).as('rename1Char');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('C');
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@rename1Char');
    cy.wait('@reloadCategories');
    cy.get('#edit-category-title').should('not.exist');
  });

  // TC_U3.2_17
  it('TC_U3.2_17_renameCategory_withName100CharsUpperBoundary_shouldSucceed', () => {
    const name100 = 'K'.repeat(100);
    const updatedList = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, categoryName: name100 } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/2', (req) => {
      expect(req.body.categoryName).to.have.length(100);
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedList[1] } });
    }).as('rename100Chars');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type(name100);
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@rename100Chars');
    cy.wait('@reloadCategories');
    cy.get('#edit-category-title').should('not.exist');
  });

  // TC_U3.2_18
  it('TC_U3.2_18_renameCategory_withName101Chars_shouldShowErrorAndNotCallApi', () => {
    cy.intercept('PUT', '**/api/v1/categories/*').as('updateCat');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('K'.repeat(101));
    cy.get('.modal-card button[type="submit"]').click();

    cy.contains('.modal-card .field-error', 'Tên danh mục không hợp lệ.').should('be.visible');
    cy.get('@updateCat.all').should('have.length', 0);
  });

  // TC_U3.2_19
  it('TC_U3.2_19_renameCategory_fixEmptyErrorDynamically_shouldClearErrorAndSave', () => {
    const updatedList = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, categoryName: 'Sinh tố' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList[1] },
    }).as('renameFixed');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear();
    cy.get('.modal-card button[type="submit"]').click();
    cy.get('.modal-card .field-error').should('be.visible');

    cy.get('#edit-category-name').type('Sinh tố');
    cy.get('.modal-card .field-error').should('not.exist');
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@renameFixed');
    cy.wait('@reloadCategories');
    cy.get('#edit-category-title').should('not.exist');
  });

  // TC_U3.2_20
  it('TC_U3.2_20_renameCategory_duplicateExistingNameAndType_shouldShowConflictError', () => {
    cy.intercept('PUT', '**/api/v1/categories/2', {
      statusCode: 409,
      body: { code: 409, message: 'Danh mục cùng tên và loại đã tồn tại' },
    }).as('renameConflict');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Mua sách');
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@renameConflict');
    cy.get('.feedback-error')
      .should('be.visible')
      .and('contain.text', 'Danh mục cùng tên và loại đã tồn tại');
  });

  // TC_U3.2_21
  it('TC_U3.2_21_renameCategory_sameNameWithDifferentType_shouldBeAllowed', () => {
    const updatedList = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, categoryName: 'Thưởng quý', categoryType: 'EXPENSE' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/2', (req) => {
      expect(req.body).to.deep.equal({ categoryName: 'Thưởng quý', categoryType: 'EXPENSE' });
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedList[1] } });
    }).as('renameDiffType');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Thưởng quý');
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@renameDiffType');
    cy.wait('@reloadCategories');
    cy.get('#edit-category-title').should('not.exist');
  });

  // TC_U3.2_22
  it('TC_U3.2_22_renameCategory_keepSameNameAndSave_shouldSucceedWithoutConflict', () => {
    cy.intercept('PUT', '**/api/v1/categories/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: baseCategories[1] },
    }).as('renameSame');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: baseCategories },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@renameSame');
    cy.wait('@reloadCategories');
    cy.get('#edit-category-title').should('not.exist');
  });

  // TC_U3.2_23
  it('TC_U3.2_23_renameCategory_whileSaving_shouldShowSavingLabelAndDisableButton', () => {
    cy.intercept('PUT', '**/api/v1/categories/2', {
      delay: 400,
      statusCode: 200,
      body: { code: 200, message: 'OK', data: baseCategories[1] },
    }).as('renameSlow');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: baseCategories },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Cafe Mới');
    cy.get('.modal-card button[type="submit"]').click();

    cy.get('.modal-card button[type="submit"]')
      .should('be.disabled')
      .and('contain.text', 'Đang lưu...');

    cy.wait('@renameSlow');
    cy.wait('@reloadCategories');
  });

  // TC_U3.2_24
  it('TC_U3.2_24_renameCategory_reopenSameCategoryAfterSuccess_shouldShowNewName', () => {
    const updatedList = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, categoryName: 'Cafe Sữa Đá' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList[1] },
    }).as('renameCat');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList },
    }).as('reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Cafe Sữa Đá');
    cy.get('.modal-card button[type="submit"]').click();
    cy.wait('@renameCat');
    cy.wait('@reloadCategories');

    cy.get('button[aria-label="Sửa danh mục Cafe Sữa Đá"]').click();
    cy.get('#edit-category-name').should('have.value', 'Cafe Sữa Đá');
  });

  // TC_U3.2_25
  it('TC_U3.2_25_renameCategory_whileSearchFilterActive_shouldReapplySearchFilter', () => {
    const updatedList = baseCategories.map((c) =>
      c.categoryId === 2 ? { ...c, categoryName: 'Trà đào' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList[1] },
    }).as('renameCat');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedList },
    }).as('reloadCategories');

    cy.get('.search-box input').type('Cafe');
    cy.get('button[aria-label="Sửa danh mục Cafe sáng"]').click();
    cy.get('#edit-category-name').clear().type('Trà đào');
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@renameCat');
    cy.wait('@reloadCategories');
    cy.contains('.category-item', 'Trà đào').should('not.exist');

    cy.get('.search-box input').clear();
    cy.contains('.category-item', 'Trà đào').should('be.visible');
  });
});
