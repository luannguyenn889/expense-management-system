describe('U3.5: E2E Automation Test - Quản Lý Danh Mục Dùng Chung Theo Quyền ADMIN', () => {
  const initialCategories = [
    { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 2, userId: null, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
    { categoryId: 3, userId: 1, categoryName: 'Cafe cá nhân', categoryType: 'EXPENSE', isActive: true },
  ];

  const visitAsRole = (role: 'USER' | 'ADMIN', categories = initialCategories) => {
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: categories },
    }).as('getCategories');

    cy.visit('/categories', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
        win.sessionStorage.setItem('expense-management-user-full-name', role === 'ADMIN' ? 'Admin Hệ Thống' : 'Nguyễn Văn A');
        win.sessionStorage.setItem('expense-management-username', role === 'ADMIN' ? 'admin' : 'nguyenvana');
        win.sessionStorage.setItem('expense-management-user-role', role);
      },
    });
    cy.wait('@getCategories', { timeout: 10000 });
  };

  // =========================================================
  // NHÓM 1: PHÂN QUYỀN HIỂN THỊ GIỮA USER THƯỜNG VÀ ADMIN
  // =========================================================

  // TC_U3.5_01
  it('TC_U3.5_01_normalUser_shouldSeeSharedCategoriesWithReadonlyHint', () => {
    visitAsRole('USER');

    cy.contains('.category-item', 'Ăn uống')
      .should('contain.text', 'Dùng chung')
      .and('contain.text', 'Mặc định');
    cy.contains('.category-item', 'Ăn uống').find('button').should('not.exist');
  });

  // TC_U3.5_02
  it('TC_U3.5_02_normalUser_shouldNotSeeAdminSharedCheckboxOrAdminNotice', () => {
    visitAsRole('USER');

    cy.contains('Danh mục dùng chung do hệ thống cung cấp; bạn có thể tạo và chỉnh sửa danh mục cá nhân.').should('be.visible');
    cy.get('input[formControlName="isShared"]').should('not.exist');
  });

  // TC_U3.5_03
  it('TC_U3.5_03_adminUser_shouldSeeAdminNoticeAndSharedCheckbox', () => {
    visitAsRole('ADMIN');

    cy.contains('Bạn đang đăng nhập với quyền Quản trị viên (có thể quản lý cả danh mục dùng chung).').should('be.visible');
    cy.get('input[formControlName="isShared"]').should('exist').and('not.be.checked');
    cy.contains('Đặt làm danh mục dùng chung (Admin)').should('be.visible');
  });

  // TC_U3.5_04
  it('TC_U3.5_04_adminUser_shouldSeeEditAndDeleteButtonsOnSharedCategories', () => {
    visitAsRole('ADMIN');

    cy.contains('.category-item', 'Ăn uống').within(() => {
      cy.get('.scope-badge.scope-shared').should('contain.text', 'Dùng chung');
      cy.get('button[aria-label="Sửa danh mục Ăn uống"]').should('be.visible');
      cy.get('button[aria-label="Xóa danh mục Ăn uống"]').should('be.visible');
    });
  });

  // TC_U3.5_05
  it('TC_U3.5_05_scopeBadges_shouldDistinguishSharedAndPersonalClearly', () => {
    visitAsRole('ADMIN');

    cy.contains('.category-item', 'Ăn uống').find('.scope-badge.scope-shared').should('contain.text', 'Dùng chung');
    cy.contains('.category-item', 'Cafe cá nhân').find('.scope-badge').should('contain.text', 'Cá nhân');
  });

  // =========================================================
  // NHÓM 2: ADMIN TẠO DANH MỤC DÙNG CHUNG & CÁ NHÂN
  // =========================================================

  // TC_U3.5_06
  it('TC_U3.5_06_admin_createSharedExpenseCategory_shouldSendIsSharedTrue', () => {
    visitAsRole('ADMIN');
    const created = { categoryId: 10, userId: null, categoryName: 'Hóa đơn điện', categoryType: 'EXPENSE', isActive: true };

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body).to.deep.equal({
        categoryName: 'Hóa đơn điện',
        categoryType: 'EXPENSE',
        isShared: true,
      });
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: created } });
    }).as('createSharedExp');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...initialCategories, created] },
    }).as('reload');

    cy.get('#category-name').type('Hóa đơn điện');
    cy.get('#category-type').select('EXPENSE');
    cy.get('input[formControlName="isShared"]').check();
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createSharedExp');
    cy.wait('@reload');
    cy.contains('.category-item', 'Hóa đơn điện')
      .should('contain.text', 'Chi tiêu')
      .and('contain.text', 'Dùng chung');
  });

  // TC_U3.5_07
  it('TC_U3.5_07_admin_createSharedIncomeCategory_shouldSendIsSharedTrue', () => {
    visitAsRole('ADMIN');
    const created = { categoryId: 11, userId: null, categoryName: 'Đầu tư', categoryType: 'INCOME', isActive: true };

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body).to.deep.equal({
        categoryName: 'Đầu tư',
        categoryType: 'INCOME',
        isShared: true,
      });
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: created } });
    }).as('createSharedInc');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...initialCategories, created] },
    }).as('reload');

    cy.get('#category-name').type('Đầu tư');
    cy.get('#category-type').select('INCOME');
    cy.get('input[formControlName="isShared"]').check();
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createSharedInc');
    cy.wait('@reload');
    cy.contains('.category-item', 'Đầu tư')
      .should('contain.text', 'Thu nhập')
      .and('contain.text', 'Dùng chung');
  });

  // TC_U3.5_08
  it('TC_U3.5_08_admin_createPersonalCategoryWhenUnchecked_shouldNotSendIsSharedTrue', () => {
    visitAsRole('ADMIN');
    const created = { categoryId: 12, userId: 99, categoryName: 'Quỹ riêng Admin', categoryType: 'EXPENSE', isActive: true };

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body).to.deep.equal({
        categoryName: 'Quỹ riêng Admin',
        categoryType: 'EXPENSE',
      });
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: created } });
    }).as('createPersonal');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [...initialCategories, created] },
    }).as('reload');

    cy.get('#category-name').type('Quỹ riêng Admin');
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createPersonal');
    cy.wait('@reload');
    cy.contains('.category-item', 'Quỹ riêng Admin').should('contain.text', 'Cá nhân');
  });

  // TC_U3.5_09
  it('TC_U3.5_09_admin_afterCreateSharedCategory_checkboxShouldUncheckAutomatically', () => {
    visitAsRole('ADMIN');
    const created = { categoryId: 13, userId: null, categoryName: 'Giáo dục', categoryType: 'EXPENSE', isActive: true };

    cy.intercept('POST', '**/api/v1/categories', { statusCode: 201, body: { code: 201, message: 'OK', data: created } }).as('create');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [...initialCategories, created] } }).as('reload');

    cy.get('#category-name').type('Giáo dục');
    cy.get('input[formControlName="isShared"]').check();
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@create');
    cy.wait('@reload');
    cy.get('input[formControlName="isShared"]').should('not.be.checked');
  });

  // TC_U3.5_10
  it('TC_U3.5_10_admin_createSharedWithEmptyName_shouldShowValidationError', () => {
    visitAsRole('ADMIN');
    cy.intercept('POST', '**/api/v1/categories').as('createCat');

    cy.get('input[formControlName="isShared"]').check();
    cy.get('.create-panel button[type="submit"]').click();

    cy.contains('.field-error', 'Tên danh mục không được để trống (tối đa 100 ký tự).').should('be.visible');
    cy.get('@createCat.all').should('have.length', 0);
  });

  // TC_U3.5_11
  it('TC_U3.5_11_admin_createSharedExceeding100Chars_shouldShowValidationError', () => {
    visitAsRole('ADMIN');
    cy.intercept('POST', '**/api/v1/categories').as('createCat');

    cy.get('#category-name').type('S'.repeat(101));
    cy.get('input[formControlName="isShared"]').check();
    cy.get('.create-panel button[type="submit"]').click();

    cy.contains('.field-error', 'Tên danh mục không được để trống (tối đa 100 ký tự).').should('be.visible');
    cy.get('@createCat.all').should('have.length', 0);
  });

  // =========================================================
  // NHÓM 3: ADMIN SỬA / XÓA DANH MỤC DÙNG CHUNG
  // =========================================================

  // TC_U3.5_12
  it('TC_U3.5_12_admin_renameSharedCategory_shouldUpdateAndKeepSharedBadge', () => {
    visitAsRole('ADMIN');
    const updatedList = initialCategories.map((c) =>
      c.categoryId === 1 ? { ...c, categoryName: 'Ẩm thực & Ăn uống' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/1', (req) => {
      expect(req.body).to.deep.equal({ categoryName: 'Ẩm thực & Ăn uống', categoryType: 'EXPENSE' });
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedList[0] } });
    }).as('renameShared');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: updatedList } }).as('reload');

    cy.get('button[aria-label="Sửa danh mục Ăn uống"]').click();
    cy.get('#edit-category-name').clear().type('Ẩm thực & Ăn uống');
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@renameShared');
    cy.wait('@reload');
    cy.contains('.category-item', 'Ẩm thực & Ăn uống').should('contain.text', 'Dùng chung');
  });

  // TC_U3.5_13
  it('TC_U3.5_13_admin_changeTypeOfSharedCategory_shouldUpdateType', () => {
    visitAsRole('ADMIN');
    const updatedList = initialCategories.map((c) =>
      c.categoryId === 1 ? { ...c, categoryType: 'INCOME' } : c,
    );

    cy.intercept('PUT', '**/api/v1/categories/1', { statusCode: 200, body: { code: 200, message: 'OK', data: updatedList[0] } }).as('changeType');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: updatedList } }).as('reload');

    cy.get('button[aria-label="Sửa danh mục Ăn uống"]').click();
    cy.get('#edit-category-type').select('INCOME');
    cy.get('.modal-card button[type="submit"]').click();

    cy.wait('@changeType');
    cy.wait('@reload');
    cy.contains('.category-item', 'Ăn uống').should('contain.text', 'Thu nhập');
  });

  // TC_U3.5_14
  it('TC_U3.5_14_admin_cancelRenameSharedCategory_shouldKeepOriginalName', () => {
    visitAsRole('ADMIN');
    cy.intercept('PUT', '**/api/v1/categories/*').as('updateCat');

    cy.get('button[aria-label="Sửa danh mục Ăn uống"]').click();
    cy.get('#edit-category-name').clear().type('Tên Nháp Dùng Chung');
    cy.get('.modal-card button.secondary-btn').click();

    cy.contains('.category-item', 'Ăn uống').should('be.visible');
    cy.get('@updateCat.all').should('have.length', 0);
  });

  // TC_U3.5_15
  it('TC_U3.5_15_admin_deleteUnusedSharedCategory_shouldRemoveFromList', () => {
    visitAsRole('ADMIN');
    const remaining = initialCategories.filter((c) => c.categoryId !== 1);

    cy.intercept('DELETE', '**/api/v1/categories/1', { statusCode: 204, body: '' }).as('delShared');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: remaining } }).as('reload');

    cy.get('button[aria-label="Xóa danh mục Ăn uống"]').click();
    cy.get('.modal-card button.danger-btn').click();

    cy.wait('@delShared');
    cy.wait('@reload');
    cy.contains('.category-item', 'Ăn uống').should('not.exist');
    cy.get('.feedback-success').should('contain.text', 'Đã xóa danh mục "Ăn uống".');
  });

  // TC_U3.5_16
  it('TC_U3.5_16_admin_deleteSharedCategoryInUse_shouldShowErrorAndKeepItem', () => {
    visitAsRole('ADMIN');
    cy.intercept('DELETE', '**/api/v1/categories/1', {
      statusCode: 400,
      body: { code: 400, message: 'Không thể xóa danh mục đang được sử dụng bởi giao dịch' },
    }).as('delInUse');

    cy.get('button[aria-label="Xóa danh mục Ăn uống"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@delInUse');

    cy.get('.feedback-error')
      .should('be.visible')
      .and('contain.text', 'Không thể xóa danh mục đang được sử dụng bởi giao dịch');
    cy.contains('.category-item', 'Ăn uống').should('be.visible');
  });

  // TC_U3.5_17
  it('TC_U3.5_17_admin_cancelDeleteSharedCategory_shouldKeepCategory', () => {
    visitAsRole('ADMIN');
    cy.intercept('DELETE', '**/api/v1/categories/*').as('delCat');

    cy.get('button[aria-label="Xóa danh mục Ăn uống"]').click();
    cy.get('.modal-card button.secondary-btn').click();

    cy.contains('.category-item', 'Ăn uống').should('be.visible');
    cy.get('@delCat.all').should('have.length', 0);
  });

  // =========================================================
  // NHÓM 4: BỘ LỌC, TÌM KIẾM & ĐỒNG BỘ CHO NGƯỜI DÙNG
  // =========================================================

  // TC_U3.5_18
  it('TC_U3.5_18_filterTabs_shouldIncludeBothSharedAndPersonalCategories', () => {
    visitAsRole('USER');

    cy.contains('.tab-button', 'Chi tiêu').click();
    cy.contains('.category-item', 'Ăn uống').should('be.visible');
    cy.contains('.category-item', 'Cafe cá nhân').should('be.visible');
  });

  // TC_U3.5_19
  it('TC_U3.5_19_searchKeyword_shouldFindBothSharedAndPersonalCategories', () => {
    visitAsRole('USER');

    cy.get('.search-box input').type('Lương');
    cy.contains('.category-item', 'Lương').should('contain.text', 'Dùng chung');
  });

  // TC_U3.5_20
  it('TC_U3.5_20_sharedCategoryCreatedByAdmin_shouldBeVisibleToNormalUser', () => {
    const withNewShared = [
      ...initialCategories,
      { categoryId: 20, userId: null, categoryName: 'Điện nước chung', categoryType: 'EXPENSE', isActive: true },
    ];
    visitAsRole('USER', withNewShared);

    cy.contains('.category-item', 'Điện nước chung')
      .should('be.visible')
      .and('contain.text', 'Dùng chung')
      .and('contain.text', 'Mặc định');
  });

  // TC_U3.5_21
  it('TC_U3.5_21_sharedIncomeCategory_shouldAppearInUserTransactionsDepositDropdown', () => {
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [{ walletId: 1, walletName: 'Ví chính', balance: 500000, walletType: 'CASH', isActive: true }] },
    }).as('getWallets');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialCategories },
    }).as('getCats');
    cy.intercept('GET', '**/api/v1/transactions*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 } },
    }).as('getTx');

    cy.visit('/transactions', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
        win.sessionStorage.setItem('expense-management-user-full-name', 'Nguyễn Văn A');
        win.sessionStorage.setItem('expense-management-username', 'nguyenvana');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.wait(['@getWallets', '@getCats', '@getTx']);

    cy.contains('button', 'Nạp tiền vào ví').click();
    cy.get('select[formControlName="categoryId"]').last().should('contain.text', 'Lương');
  });

  // TC_U3.5_22
  it('TC_U3.5_22_adminPermissions_shouldPersistAfterReload', () => {
    visitAsRole('ADMIN');
    cy.reload();
    cy.wait('@getCategories');

    cy.get('input[formControlName="isShared"]').should('exist');
    cy.get('button[aria-label="Sửa danh mục Ăn uống"]').should('be.visible');
  });

  // TC_U3.5_23
  it('TC_U3.5_23_admin_createSharedWithSpaces_shouldTrimNameAndSendIsShared', () => {
    visitAsRole('ADMIN');
    const created = { categoryId: 14, userId: null, categoryName: 'Du lịch chung', categoryType: 'EXPENSE', isActive: true };

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      expect(req.body).to.deep.equal({ categoryName: 'Du lịch chung', categoryType: 'EXPENSE', isShared: true });
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: created } });
    }).as('createTrim');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [...initialCategories, created] } }).as('reload');

    cy.get('#category-name').type('   Du lịch chung   ');
    cy.get('input[formControlName="isShared"]').check();
    cy.get('.create-panel button[type="submit"]').click();

    cy.wait('@createTrim');
    cy.wait('@reload');
    cy.contains('.category-item', 'Du lịch chung').should('contain.text', 'Dùng chung');
  });

  // TC_U3.5_24
  it('TC_U3.5_24_admin_afterCreateShared_shouldUpdateSummaryCounts', () => {
    visitAsRole('ADMIN');
    const created = { categoryId: 15, userId: null, categoryName: 'Bảo hiểm y tế', categoryType: 'EXPENSE', isActive: true };

    cy.intercept('POST', '**/api/v1/categories', { statusCode: 201, body: { code: 201, message: 'OK', data: created } }).as('create');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [...initialCategories, created] } }).as('reload');

    cy.get('#category-name').type('Bảo hiểm y tế');
    cy.get('input[formControlName="isShared"]').check();
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@create');
    cy.wait('@reload');

    cy.contains('.summary-pill', 'Tổng danh mục').find('strong').should('contain.text', '4');
    cy.get('.summary-pill-expense strong').should('contain.text', '3');
  });

  // TC_U3.5_25
  it('TC_U3.5_25_admin_editSharedClickBackdrop_shouldCloseWithoutSaving', () => {
    visitAsRole('ADMIN');
    cy.intercept('PUT', '**/api/v1/categories/*').as('updateCat');

    cy.get('button[aria-label="Sửa danh mục Ăn uống"]').click();
    cy.get('#edit-category-name').clear().type('Nháp Backdrop');
    cy.get('.dialog-backdrop').click('topLeft');

    cy.get('#edit-category-title').should('not.exist');
    cy.contains('.category-item', 'Ăn uống').should('be.visible');
    cy.get('@updateCat.all').should('have.length', 0);
  });

  // TC_U3.5_26
  it('TC_U3.5_26_admin_deleteSharedClickBackdrop_shouldCloseWithoutDeleting', () => {
    visitAsRole('ADMIN');
    cy.intercept('DELETE', '**/api/v1/categories/*').as('delCat');

    cy.get('button[aria-label="Xóa danh mục Ăn uống"]').click();
    cy.get('.dialog-backdrop').click('topLeft');

    cy.get('#delete-category-title').should('not.exist');
    cy.contains('.category-item', 'Ăn uống').should('be.visible');
    cy.get('@delCat.all').should('have.length', 0);
  });

  // TC_U3.5_27
  it('TC_U3.5_27_admin_renameSharedWithEmptyName_shouldShowErrorAndNotCallApi', () => {
    visitAsRole('ADMIN');
    cy.intercept('PUT', '**/api/v1/categories/*').as('updateCat');

    cy.get('button[aria-label="Sửa danh mục Ăn uống"]').click();
    cy.get('#edit-category-name').clear();
    cy.get('.modal-card button[type="submit"]').click();

    cy.contains('.modal-card .field-error', 'Tên danh mục không hợp lệ.').should('be.visible');
    cy.get('@updateCat.all').should('have.length', 0);
  });

  // TC_U3.5_28
  it('TC_U3.5_28_admin_createDuplicateSharedCategory_shouldShowConflictError', () => {
    visitAsRole('ADMIN');
    cy.intercept('POST', '**/api/v1/categories', {
      statusCode: 409,
      body: { code: 409, message: 'Danh mục dùng chung cùng tên và loại đã tồn tại' },
    }).as('dupShared');

    cy.get('#category-name').type('Ăn uống');
    cy.get('input[formControlName="isShared"]').check();
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@dupShared');

    cy.get('.feedback-error')
      .should('be.visible')
      .and('contain.text', 'Danh mục dùng chung cùng tên và loại đã tồn tại');
  });

  // TC_U3.5_29
  it('TC_U3.5_29_normalUser_whenSwitchingTabs_sharedCategoriesRemainReadonly', () => {
    visitAsRole('USER');

    cy.contains('.tab-button', 'Chi tiêu').click();
    cy.contains('.category-item', 'Ăn uống').should('contain.text', 'Mặc định').find('button').should('not.exist');

    cy.contains('.tab-button', 'Thu nhập').click();
    cy.contains('.category-item', 'Lương').should('contain.text', 'Mặc định').find('button').should('not.exist');
  });

  // TC_U3.5_30
  it('TC_U3.5_30_normalUser_transactionsFilterDropdown_shouldIncludeSharedAndPersonalCategories', () => {
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [] },
    }).as('getWallets');
    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialCategories },
    }).as('getCats');
    cy.intercept('GET', '**/api/v1/transactions*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 } },
    }).as('getTx');

    cy.visit('/transactions', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
        win.sessionStorage.setItem('expense-management-user-full-name', 'Nguyễn Văn A');
        win.sessionStorage.setItem('expense-management-username', 'nguyenvana');
        win.sessionStorage.setItem('expense-management-user-role', 'USER');
      },
    });
    cy.wait(['@getWallets', '@getCats', '@getTx']);

    cy.get('.filter-card select[formControlName="categoryId"]')
      .should('contain.text', 'Ăn uống')
      .and('contain.text', 'Lương')
      .and('contain.text', 'Cafe cá nhân');
  });
});
