describe('U3.1: E2E Automation Test - Tạo Danh Mục Cá Nhân', () => {
  const baseCategories = [
    { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 2, userId: null, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
    { categoryId: 3, userId: 1, categoryName: 'Cafe cá nhân', categoryType: 'EXPENSE', isActive: true },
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

  // TC_U3.1_01
  it('TC_U3.1_01_createForm_defaultState_shouldRenderEmptyNameAndExpenseTypeForUser', () => {
    cy.get('#category-name').should('be.visible').and('have.value', '');
    cy.get('#category-type').should('have.value', 'EXPENSE');
    cy.get('.create-panel button[type="submit"]').should('contain.text', 'Tạo danh mục');
    cy.get('.create-panel input[formControlName="isShared"]').should('not.exist');
  });

  // TC_U3.1_02
  it('TC_U3.1_02_createCategory_expensePersonal_shouldCreateAndShowInList', () => {
    const newCat = {
      categoryId: 10,
      userId: 1,
      categoryName: 'Mua sắm',
      categoryType: 'EXPENSE',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body).to.deep.equal({ categoryName: 'Mua sắm', categoryType: 'EXPENSE' });
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: newCat } });
    }).as('createExpense');

    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type('Mua sắm');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createExpense');
    cy.wait('@reloadCategories');
    cy.get('.feedback-success')
      .should('be.visible')
      .and('contain.text', 'Đã tạo danh mục "Mua sắm" thành công.');
    cy.contains('.category-item', 'Mua sắm')
      .should('contain.text', 'Chi tiêu')
      .and('contain.text', 'Cá nhân');
  });

  // TC_U3.1_03
  it('TC_U3.1_03_createCategory_incomePersonal_shouldCreateAndShowIncomeBadge', () => {
    const newCat = {
      categoryId: 11,
      userId: 1,
      categoryName: 'Bán hàng online',
      categoryType: 'INCOME',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body).to.deep.equal({ categoryName: 'Bán hàng online', categoryType: 'INCOME' });
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: newCat } });
    }).as('createIncome');

    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type('Bán hàng online');
    cy.get('#category-type').select('INCOME');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createIncome');
    cy.wait('@reloadCategories');
    cy.contains('.category-item', 'Bán hàng online')
      .should('contain.text', 'Thu nhập')
      .and('contain.text', 'Cá nhân');
  });

  // TC_U3.1_04
  it('TC_U3.1_04_createCategory_afterSuccess_shouldResetNameAndKeepSelectedType', () => {
    const newCat = {
      categoryId: 12,
      userId: 1,
      categoryName: 'Thưởng dự án',
      categoryType: 'INCOME',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: newCat },
    }).as('createCat');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type('Thưởng dự án');
    cy.get('#category-type').select('INCOME');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createCat');
    cy.wait('@reloadCategories');
    cy.get('#category-name').should('have.value', '');
    cy.get('#category-type').should('have.value', 'INCOME');
  });

  // TC_U3.1_05
  it('TC_U3.1_05_createCategory_expense_shouldIncrementTotalAndExpenseCount', () => {
    const newCat = {
      categoryId: 13,
      userId: 1,
      categoryName: 'Gửi xe',
      categoryType: 'EXPENSE',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: newCat },
    }).as('createCat');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type('Gửi xe');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createCat');
    cy.wait('@reloadCategories');
    cy.contains('.summary-pill', 'Tổng danh mục').find('strong').should('contain.text', '4');
    cy.get('.summary-pill-expense strong').should('contain.text', '3');
    cy.get('.summary-pill-income strong').should('contain.text', '1');
  });

  // TC_U3.1_06
  it('TC_U3.1_06_createCategory_income_shouldIncrementTotalAndIncomeCount', () => {
    const newCat = {
      categoryId: 14,
      userId: 1,
      categoryName: 'Cổ tức',
      categoryType: 'INCOME',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: newCat },
    }).as('createCat');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type('Cổ tức');
    cy.get('#category-type').select('INCOME');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createCat');
    cy.wait('@reloadCategories');
    cy.contains('.summary-pill', 'Tổng danh mục').find('strong').should('contain.text', '4');
    cy.get('.summary-pill-income strong').should('contain.text', '2');
    cy.get('.summary-pill-expense strong').should('contain.text', '2');
  });

  // TC_U3.1_07
  it('TC_U3.1_07_createCategory_shouldUpdateFilteredCountBadge', () => {
    const newCat = {
      categoryId: 15,
      userId: 1,
      categoryName: 'Du lịch',
      categoryType: 'EXPENSE',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: newCat },
    }).as('createCat');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('.category-count').should('contain.text', '3');
    cy.get('#category-name').type('Du lịch');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createCat');
    cy.wait('@reloadCategories');
    cy.get('.category-count').should('contain.text', '4');
  });

  // TC_U3.1_08
  it('TC_U3.1_08_createCategory_withLeadingTrailingSpaces_shouldTrimName', () => {
    const newCat = {
      categoryId: 16,
      userId: 1,
      categoryName: 'Ăn vặt buổi chiều',
      categoryType: 'EXPENSE',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body.categoryName).to.equal('Ăn vặt buổi chiều');
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: newCat } });
    }).as('createTrim');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type('   Ăn vặt buổi chiều   ');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createTrim');
    cy.wait('@reloadCategories');
    cy.contains('.category-item', 'Ăn vặt buổi chiều').should('be.visible');
  });

  // TC_U3.1_09
  it('TC_U3.1_09_createCategory_byPressingEnterKey_shouldSubmitSuccessfully', () => {
    const newCat = {
      categoryId: 17,
      userId: 1,
      categoryName: 'Sách vở',
      categoryType: 'EXPENSE',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: newCat },
    }).as('createEnter');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type('Sách vở{enter}');

    cy.wait('@createEnter');
    cy.wait('@reloadCategories');
    cy.get('.feedback-success').should('contain.text', 'Đã tạo danh mục "Sách vở" thành công.');
  });

  // TC_U3.1_10
  it('TC_U3.1_10_createCategory_withEmptyName_shouldShowErrorAndNotCallApi', () => {
    cy.intercept('POST', '**/api/v1/categories').as('createCat');

    cy.get('#category-name').clear();
    cy.get('.create-panel button[type="submit"]').click();

    cy.contains('.field-error', 'Tên danh mục không được để trống (tối đa 100 ký tự).').should(
      'be.visible',
    );
    cy.get('@createCat.all').should('have.length', 0);
  });

  // TC_U3.1_11
  it('TC_U3.1_11_createCategory_withWhitespaceOnlyName_shouldShowErrorAndNotCallApi', () => {
    cy.intercept('POST', '**/api/v1/categories').as('createCat');

    cy.get('#category-name').type('     ');
    cy.get('.create-panel button[type="submit"]').click();

    cy.contains('.field-error', 'Tên danh mục không được để trống (tối đa 100 ký tự).').should(
      'be.visible',
    );
    cy.get('@createCat.all').should('have.length', 0);
  });

  // TC_U3.1_12
  it('TC_U3.1_12_createCategory_pressEnterWhenEmpty_shouldShowErrorAndNotCallApi', () => {
    cy.intercept('POST', '**/api/v1/categories').as('createCat');

    cy.get('#category-name').type('{enter}');

    cy.contains('.field-error', 'Tên danh mục không được để trống (tối đa 100 ký tự).').should(
      'be.visible',
    );
    cy.get('@createCat.all').should('have.length', 0);
  });

  // TC_U3.1_13
  it('TC_U3.1_13_createCategory_withName1CharLowerBoundary_shouldSucceed', () => {
    const newCat = {
      categoryId: 18,
      userId: 1,
      categoryName: 'A',
      categoryType: 'EXPENSE',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body.categoryName).to.equal('A');
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: newCat } });
    }).as('create1Char');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type('A');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@create1Char');
    cy.wait('@reloadCategories');
    cy.get('.feedback-success').should('be.visible');
  });

  // TC_U3.1_14
  it('TC_U3.1_14_createCategory_withName100CharsUpperBoundary_shouldSucceed', () => {
    const name100 = 'D'.repeat(100);
    const newCat = {
      categoryId: 19,
      userId: 1,
      categoryName: name100,
      categoryType: 'EXPENSE',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body.categoryName).to.have.length(100);
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: newCat } });
    }).as('create100Chars');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type(name100);
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@create100Chars');
    cy.wait('@reloadCategories');
    cy.get('.feedback-success').should('be.visible');
  });

  // TC_U3.1_15
  it('TC_U3.1_15_createCategory_withName101Chars_shouldShowMaxLengthErrorAndNotCallApi', () => {
    cy.intercept('POST', '**/api/v1/categories').as('createCat');

    cy.get('#category-name').type('D'.repeat(101));
    cy.get('.create-panel button[type="submit"]').click();

    cy.contains('.field-error', 'Tên danh mục không được để trống (tối đa 100 ký tự).').should(
      'be.visible',
    );
    cy.get('@createCat.all').should('have.length', 0);
  });

  // TC_U3.1_16
  it('TC_U3.1_16_createCategory_withVietnameseAndSymbols_shouldSaveAccurately', () => {
    const specialName = 'Tiền điện & nước T12/2026';
    const newCat = {
      categoryId: 20,
      userId: 1,
      categoryName: specialName,
      categoryType: 'EXPENSE',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body.categoryName).to.equal(specialName);
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: newCat } });
    }).as('createSpecial');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type(specialName);
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createSpecial');
    cy.wait('@reloadCategories');
    cy.contains('.category-item', specialName).should('be.visible');
  });

  // TC_U3.1_17
  it('TC_U3.1_17_createCategory_fixEmptyErrorDynamically_shouldClearErrorAndCreate', () => {
    const newCat = {
      categoryId: 21,
      userId: 1,
      categoryName: 'Y tế',
      categoryType: 'EXPENSE',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: newCat },
    }).as('createFixed');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('.create-panel button[type="submit"]').click();
    cy.get('.create-panel .field-error').should('be.visible');

    cy.get('#category-name').type('Y tế');
    cy.get('.create-panel .field-error').should('not.exist');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createFixed');
    cy.wait('@reloadCategories');
    cy.get('.feedback-success').should('be.visible');
  });

  // TC_U3.1_18
  it('TC_U3.1_18_createCategory_duplicatePersonalNameAndType_shouldShowConflictError', () => {
    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 409,
      body: { code: 409, message: 'Danh mục đã tồn tại' },
    }).as('createDup');

    cy.get('#category-name').type('Cafe cá nhân');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createDup');
    cy.get('.feedback-error').should('be.visible').and('contain.text', 'Danh mục đã tồn tại');
  });

  // TC_U3.1_19
  it('TC_U3.1_19_createCategory_duplicateSharedDefaultNameAndType_shouldShowConflictError', () => {
    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 409,
      body: { code: 409, message: 'Danh mục dùng chung cùng tên và loại đã tồn tại' },
    }).as('createDupShared');

    cy.get('#category-name').type('Ăn uống');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createDupShared');
    cy.get('.feedback-error')
      .should('be.visible')
      .and('contain.text', 'Danh mục dùng chung cùng tên và loại đã tồn tại');
  });

  // TC_U3.1_20
  it('TC_U3.1_20_createCategory_sameNameWithDifferentType_shouldBeAllowed', () => {
    const newCat = {
      categoryId: 22,
      userId: 1,
      categoryName: 'Ăn uống',
      categoryType: 'INCOME',
      isActive: true,
    };

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body).to.deep.equal({ categoryName: 'Ăn uống', categoryType: 'INCOME' });
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: newCat } });
    }).as('createDiffType');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type('Ăn uống');
    cy.get('#category-type').select('INCOME');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createDiffType');
    cy.wait('@reloadCategories');
    cy.get('.feedback-success').should('be.visible');
  });

  // TC_U3.1_21
  it('TC_U3.1_21_createCategory_multipleCategoriesSequentially_shouldDisplayBoth', () => {
    const cat1 = { categoryId: 23, userId: 1, categoryName: 'Gym', categoryType: 'EXPENSE', isActive: true };
    const cat2 = { categoryId: 24, userId: 1, categoryName: 'Freelance', categoryType: 'INCOME', isActive: true };

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: cat1 },
    }).as('create1');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, cat1] },
    }).as('reload1');

    cy.get('#category-name').type('Gym');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@create1');
    cy.wait('@reload1');

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: cat2 },
    }).as('create2');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, cat1, cat2] },
    }).as('reload2');

    cy.get('#category-name').type('Freelance');
    cy.get('#category-type').select('INCOME');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@create2');
    cy.wait('@reload2');

    cy.contains('.category-item', 'Gym').should('be.visible');
    cy.contains('.category-item', 'Freelance').should('be.visible');
  });

  // TC_U3.1_22
  it('TC_U3.1_22_createCategory_whileSubmitting_shouldShowLoadingAndDisableButton', () => {
    const newCat = { categoryId: 25, userId: 1, categoryName: 'Chờ tạo', categoryType: 'EXPENSE', isActive: true };

    cy.intercept('POST', '**/api/v1/categories', {
      delay: 400,
      statusCode: 201,
      body: { code: 201, message: 'OK', data: newCat },
    }).as('createSlow');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type('Chờ tạo');
    cy.get('.create-panel button[type="submit"]').click();

    cy.get('.create-panel button[type="submit"]')
      .should('be.disabled')
      .and('contain.text', 'Đang tạo...');

    cy.wait('@createSlow');
    cy.wait('@reloadCategories');
  });

  // TC_U3.1_23
  it('TC_U3.1_23_createCategory_incomeWhileExpenseTabActive_shouldAppearInIncomeTab', () => {
    const newCat = { categoryId: 26, userId: 1, categoryName: 'Tiền lãi', categoryType: 'INCOME', isActive: true };

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: newCat },
    }).as('createIncome');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.contains('.tab-button', 'Chi tiêu').click();
    cy.get('#category-name').type('Tiền lãi');
    cy.get('#category-type').select('INCOME');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createIncome');
    cy.wait('@reloadCategories');
    cy.get('.feedback-success').should('be.visible');

    cy.contains('.tab-button', 'Thu nhập').click();
    cy.contains('.category-item', 'Tiền lãi').should('be.visible');
  });

  // TC_U3.1_24
  it('TC_U3.1_24_createCategory_shouldPersistAfterPageReload', () => {
    const newCat = { categoryId: 27, userId: 1, categoryName: 'Bảo hiểm', categoryType: 'EXPENSE', isActive: true };

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: newCat },
    }).as('createCat');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('#category-name').type('Bảo hiểm');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@createCat');
    cy.wait('@reloadCategories');

    cy.reload();
    cy.wait('@reloadCategories');
    cy.contains('.category-item', 'Bảo hiểm').should('be.visible');
  });

  // TC_U3.1_25
  it('TC_U3.1_25_createCategory_whileSearchFilterActive_shouldAppearWhenClearingSearch', () => {
    const newCat = { categoryId: 28, userId: 1, categoryName: 'Học phí', categoryType: 'EXPENSE', isActive: true };

    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: newCat },
    }).as('createCat');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...baseCategories, newCat] },
    }).as('reloadCategories');

    cy.get('.search-box input').type('Cafe');
    cy.get('#category-name').type('Học phí');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@createCat');
    cy.wait('@reloadCategories');

    cy.contains('.category-item', 'Học phí').should('not.exist');
    cy.get('.search-box input').clear();
    cy.contains('.category-item', 'Học phí').should('be.visible');
  });
});
